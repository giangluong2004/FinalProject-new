from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from database.models.order import Order, OrderItem, OrderStatusHistory
from database.models.payment import Payment
from shared.constants import OrderStatus
from shared.response import to_dict_safe
from services.order_service.schemas import OrderCreate, OrderUpdate
from shared.utils import paginate, generate_transaction_code, compute_driver_collect_amount


class OrderRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_all(
        self,
        page: int = 1,
        size: int = 10,
        customer_id: Optional[int] = None,
        status: Optional[str] = None,
        q: Optional[str] = None,
        order_ids: Optional[List[int]] = None,
    ) -> Tuple[List[Order], int]:
        query = self.db.query(Order)

        if order_ids is not None:
            if len(order_ids) == 0:
                return [], 0
            query = query.filter(Order.id.in_(order_ids))

        if customer_id is not None:
            query = query.filter(Order.customer_id == customer_id)

        if status and status.lower() != "all":
            # Map string to OrderStatus enum if needed
            status_clean = status.lower().strip()
            query = query.filter(Order.status == status_clean)

        if q and q.strip():
            kw = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    Order.order_code.ilike(kw),
                    Order.receiver_name.ilike(kw),
                    Order.receiver_phone.ilike(kw),
                    Order.pickup_address.ilike(kw),
                    Order.delivery_address.ilike(kw)
                )
            )

        query = query.order_by(Order.id.desc())
        total = query.count()
        orders = paginate(query, page, size).all()
        return orders, total

    def get_by_id(self, order_id: int) -> Optional[Order]:
        return self.db.query(Order).filter(Order.id == order_id).first()

    def get_by_code(self, order_code: str) -> Optional[Order]:
        return self.db.query(Order).filter(Order.order_code == order_code).first()

    def get_by_code_with_details(self, order_code: str) -> Optional[dict]:
        order = self.get_by_code(order_code)
        if not order:
            return None
        return self.get_by_id_with_details(order.id)

    def get_by_id_with_details(self, order_id: int) -> Optional[dict]:
        order = self.get_by_id(order_id)
        if not order:
            return None

        items = self.db.query(OrderItem).filter(OrderItem.order_id == order_id).all()
        history = (
            self.db.query(OrderStatusHistory)
            .filter(OrderStatusHistory.order_id == order_id)
            .order_by(OrderStatusHistory.id.asc())
            .all()
        )

        order_dict = to_dict_safe(order)
        order_dict["items"] = [to_dict_safe(item) for item in items]
        order_dict["history"] = [to_dict_safe(h) for h in history]
        return order_dict

    def create(
        self,
        data: OrderCreate,
        order_code: str,
        calculated_cost: float,
        total_weight: float
    ) -> Order:
        order = Order(
            order_code=order_code,
            customer_id=data.customer_id,
            pickup_address=data.pickup_address,
            delivery_address=data.delivery_address,
            receiver_name=data.receiver_name,
            receiver_phone=data.receiver_phone,
            shipping_type=(data.shipping_type or "standard").lower(),
            total_weight=total_weight,
            total_cost=calculated_cost,
            cod_amount=float(data.cod_amount or 0.0),
            shipping_payer=(data.shipping_payer or "sender").lower(),
            payment_method=(data.payment_method or "cod").lower(),
            payment_status="unpaid",
            note=data.note,
            status=OrderStatus.PENDING
        )
        self.db.add(order)
        self.db.flush()

        for item_data in data.items:
            item = OrderItem(
                order_id=order.id,
                item_name=item_data.item_name,
                quantity=item_data.quantity,
                weight=item_data.weight,
                description=item_data.description
            )
            self.db.add(item)

        # Khởi tạo bản ghi thanh toán/COD tương ứng ngay cùng transaction
        driver_collect = compute_driver_collect_amount(order)
        self.db.add(Payment(
            transaction_code=generate_transaction_code(),
            order_id=order.id,
            order_code=order.order_code,
            customer_id=order.customer_id,
            payment_method=order.payment_method,
            shipping_payer=order.shipping_payer,
            shipping_fee=float(order.total_cost or 0.0),
            cod_amount=float(order.cod_amount or 0.0),
            amount_paid=0.0,
            driver_collect_amount=driver_collect,
            collected_amount=0.0,
            status="unpaid",
            transfer_content=f"TT {order.order_code}",
        ))

        # Tạo bản ghi vết lịch sử đầu tiên
        init_history = OrderStatusHistory(
            order_id=order.id,
            status=OrderStatus.PENDING,
            changed_by=data.customer_id,
            note="Khởi tạo đơn hàng thành công trên hệ thống"
        )
        self.db.add(init_history)

        self.db.commit()
        self.db.refresh(order)
        return order

    def update(self, order: Order, data: OrderUpdate) -> Order:
        update_data = data.model_dump(exclude_unset=True)
        old_status = order.status

        for key, value in update_data.items():
            setattr(order, key, value)

        # Nếu có thay đổi trạng thái, ghi nhận vào history
        if "status" in update_data and update_data["status"] != old_status:
            history = OrderStatusHistory(
                order_id=order.id,
                status=order.status,
                note=data.note or f"Chuyển trạng thái đơn sang {order.status}"
            )
            self.db.add(history)

        self.db.commit()
        self.db.refresh(order)
        return order

    def cancel_order(self, order: Order, user_id: Optional[int] = None) -> Order:
        order.status = OrderStatus.CANCELLED
        payment = self.db.query(Payment).filter(Payment.order_id == order.id).first()
        if (order.payment_status or "").lower() == "paid":
            order.payment_status = "refunded"
            if payment:
                payment.status = "refunded"
                payment.note = "Hoàn cước thanh toán trước do đơn hàng bị hủy"
        elif payment:
            payment.driver_collect_amount = 0.0

        history = OrderStatusHistory(
            order_id=order.id,
            status=OrderStatus.CANCELLED,
            changed_by=user_id,
            note="Đơn hàng đã được yêu cầu hủy"
        )
        self.db.add(history)
        self.db.commit()
        self.db.refresh(order)
        return order

    def delete(self, order: Order):
        # Xóa các mục con trước
        self.db.query(OrderItem).filter(OrderItem.order_id == order.id).delete()
        self.db.query(OrderStatusHistory).filter(OrderStatusHistory.order_id == order.id).delete()
        self.db.query(Payment).filter(Payment.order_id == order.id).delete()
        self.db.delete(order)
        self.db.commit()

    def get_stats(self, customer_id: Optional[int] = None, order_ids: Optional[List[int]] = None) -> dict:
        query = self.db.query(Order)
        if order_ids is not None:
            if len(order_ids) == 0:
                return {
                    "total_orders": 0, "pending": 0, "confirmed": 0,
                    "picking_up": 0, "shipping": 0, "delivered": 0, "cancelled": 0
                }
            query = query.filter(Order.id.in_(order_ids))
        if customer_id is not None:
            query = query.filter(Order.customer_id == customer_id)

        all_orders = query.all()
        total_orders = len(all_orders)

        counts = {
            "total_orders": total_orders,
            "pending": 0,
            "confirmed": 0,
            "picking_up": 0,
            "shipping": 0,
            "delivered": 0,
            "cancelled": 0
        }

        for o in all_orders:
            st = o.status.value if hasattr(o.status, "value") else str(o.status)
            st_key = st.lower()
            if st_key in counts:
                counts[st_key] += 1

        return counts

    def process_order(
        self,
        order: Order,
        status: OrderStatus,
        user_id: Optional[int] = None,
        note: Optional[str] = None,
    ) -> Order:
        status_value = status.value if hasattr(status, "value") else str(status)
        order.status = status

        history = OrderStatusHistory(
            order_id=order.id,
            status=status,
            changed_by=user_id,
            note=note or f"Cập nhật trạng thái đơn hàng sang {status_value}",
        )

        self.db.add(history)
        self.db.commit()
        self.db.refresh(order)
        return order