from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from database.models.order import Order, OrderItem, OrderStatusHistory
from shared.constants import OrderStatus
from shared.response import to_dict_safe
from services.order_service.schemas import OrderCreate, OrderUpdate
from shared.utils import paginate


class OrderRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_all(
        self,
        page: int = 1,
        size: int = 10,
        customer_id: Optional[int] = None,
        status: Optional[str] = None,
        q: Optional[str] = None
    ) -> Tuple[List[Order], int]:
        query = self.db.query(Order)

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
            total_weight=total_weight,
            total_cost=calculated_cost,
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
        self.db.delete(order)
        self.db.commit()

    def get_stats(self, customer_id: Optional[int] = None) -> dict:
        query = self.db.query(Order)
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