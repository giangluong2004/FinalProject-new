from datetime import datetime
from typing import Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_
from database.models.order import Order, OrderStatusHistory
from database.models.payment import Payment
from database.models.shipment import Shipment
from shared.constants import OrderStatus
from shared.utils import (
    generate_transaction_code,
    generate_settlement_code,
    paginate,
    compute_driver_collect_amount,
    compute_net_cod_return,
)


class PaymentRepository:
    def __init__(self, db: Session):
        self.db = db

    def ensure_payment_for_order(self, order: Order) -> Payment:
        payment = self.db.query(Payment).filter(Payment.order_id == order.id).first()
        if payment:
            # Đồng bộ thông số cơ bản nếu đơn thay đổi phương thức/trạng thái
            changed = False
            expected_collect = compute_driver_collect_amount(order)
            if payment.driver_collect_amount != expected_collect and payment.status == "unpaid":
                payment.driver_collect_amount = expected_collect
                changed = True
            if changed:
                self.db.commit()
                self.db.refresh(payment)
            return payment

        driver_collect = compute_driver_collect_amount(order)
        pay_status = (order.payment_status or "unpaid").lower()
        payment = Payment(
            transaction_code=generate_transaction_code(),
            order_id=order.id,
            order_code=order.order_code,
            customer_id=order.customer_id,
            payment_method=(order.payment_method or "cod").lower(),
            shipping_payer=(order.shipping_payer or "sender").lower(),
            shipping_fee=float(order.total_cost or 0.0),
            cod_amount=float(order.cod_amount or 0.0),
            amount_paid=float(order.total_cost or 0.0) if pay_status in ("paid", "settled") else 0.0,
            driver_collect_amount=driver_collect,
            collected_amount=driver_collect if pay_status in ("cod_collected", "settled") else 0.0,
            status=pay_status,
            transfer_content=f"TT {order.order_code}",
            paid_at=order.paid_at,
        )
        self.db.add(payment)
        self.db.commit()
        self.db.refresh(payment)
        return payment

    def sync_all_missing_payments(self, order_ids: Optional[List[int]] = None, customer_id: Optional[int] = None):
        q = self.db.query(Order)
        if customer_id is not None:
            q = q.filter(Order.customer_id == customer_id)
        if order_ids is not None:
            if not order_ids:
                return
            q = q.filter(Order.id.in_(order_ids))

        existing_ids = {r[0] for r in self.db.query(Payment.order_id).all()}
        orders = q.all()
        created_any = False
        for o in orders:
            if o.id not in existing_ids:
                driver_collect = compute_driver_collect_amount(o)
                pay_status = (o.payment_status or "unpaid").lower()
                self.db.add(Payment(
                    transaction_code=generate_transaction_code(),
                    order_id=o.id,
                    order_code=o.order_code,
                    customer_id=o.customer_id,
                    payment_method=(o.payment_method or "cod").lower(),
                    shipping_payer=(o.shipping_payer or "sender").lower(),
                    shipping_fee=float(o.total_cost or 0.0),
                    cod_amount=float(o.cod_amount or 0.0),
                    amount_paid=float(o.total_cost or 0.0) if pay_status in ("paid", "settled") else 0.0,
                    driver_collect_amount=driver_collect,
                    collected_amount=driver_collect if pay_status in ("cod_collected", "settled") else 0.0,
                    status=pay_status,
                    transfer_content=f"TT {o.order_code}",
                    paid_at=o.paid_at,
                ))
                created_any = True
        if created_any:
            self.db.commit()

    def get_all(
        self,
        page: int = 1,
        size: int = 10,
        status: Optional[str] = None,
        method: Optional[str] = None,
        q: Optional[str] = None,
        customer_id: Optional[int] = None,
        order_ids: Optional[List[int]] = None,
    ) -> Tuple[List[Tuple[Payment, Order]], int]:
        self.sync_all_missing_payments(order_ids=order_ids, customer_id=customer_id)

        query = self.db.query(Payment, Order).join(Order, Payment.order_id == Order.id)

        if customer_id is not None:
            query = query.filter(Payment.customer_id == customer_id)
        if order_ids is not None:
            if not order_ids:
                return [], 0
            query = query.filter(Payment.order_id.in_(order_ids))
        if status and status.lower() != "all":
            query = query.filter(Payment.status == status.lower().strip())
        if method and method.lower() != "all":
            query = query.filter(Payment.payment_method == method.lower().strip())
        if q and q.strip():
            kw = f"%{q.strip()}%"
            query = query.filter(
                or_(
                    Payment.order_code.ilike(kw),
                    Payment.transaction_code.ilike(kw),
                    Order.receiver_name.ilike(kw),
                    Order.receiver_phone.ilike(kw),
                )
            )

        query = query.order_by(Payment.id.desc())
        total = query.count()
        rows = paginate(query, page, size).all()
        return rows, total

    def get_stats(self, customer_id: Optional[int] = None, order_ids: Optional[List[int]] = None) -> dict:
        self.sync_all_missing_payments(order_ids=order_ids, customer_id=customer_id)

        query = self.db.query(Payment, Order).join(Order, Payment.order_id == Order.id)
        if customer_id is not None:
            query = query.filter(Payment.customer_id == customer_id)
        if order_ids is not None:
            if not order_ids:
                return {
                    "total_transactions": 0, "unpaid_count": 0, "paid_count": 0,
                    "cod_collected_count": 0, "settled_count": 0,
                    "total_shipping_revenue": 0.0, "paid_online_total": 0.0,
                    "driver_holding_cod": 0.0, "settled_cod_total": 0.0, "pending_collect_total": 0.0
                }
            query = query.filter(Payment.order_id.in_(order_ids))

        rows = query.all()
        stats = {
            "total_transactions": len(rows),
            "unpaid_count": 0,
            "paid_count": 0,
            "cod_collected_count": 0,
            "settled_count": 0,
            "total_shipping_revenue": 0.0,
            "paid_online_total": 0.0,
            "driver_holding_cod": 0.0,
            "settled_cod_total": 0.0,
            "pending_collect_total": 0.0,
        }

        for p, o in rows:
            ost = (o.status.value if hasattr(o.status, "value") else str(o.status)).lower()
            pst = (p.status or "unpaid").lower()
            if ost != OrderStatus.CANCELLED.value:
                stats["total_shipping_revenue"] += float(p.shipping_fee or 0.0)

            if pst == "unpaid" and ost != OrderStatus.CANCELLED.value:
                stats["unpaid_count"] += 1
                stats["pending_collect_total"] += float(p.driver_collect_amount or 0.0)
            elif pst == "paid":
                stats["paid_count"] += 1
                stats["paid_online_total"] += float(p.amount_paid or 0.0)
                if float(p.cod_amount or 0.0) > 0 and ost != OrderStatus.CANCELLED.value:
                    stats["pending_collect_total"] += float(p.cod_amount or 0.0)
            elif pst == "cod_collected":
                stats["cod_collected_count"] += 1
                stats["driver_holding_cod"] += float(p.collected_amount or 0.0)
            elif pst == "settled":
                stats["settled_count"] += 1
                stats["settled_cod_total"] += compute_net_cod_return(p)

        return stats

    def mark_paid(self, order: Order, payment: Payment, method: str, user_id: int, note: Optional[str] = None) -> Payment:
        now = datetime.now()
        payment.payment_method = method
        payment.amount_paid = float(order.total_cost or 0.0)
        payment.status = "paid"
        payment.paid_by = user_id
        payment.paid_at = now
        # Đã trả cước trước -> tài xế chỉ cần thu hộ COD (nếu có)
        payment.driver_collect_amount = round(float(order.cod_amount or 0.0))
        if note:
            payment.note = note

        order.payment_method = method
        order.payment_status = "paid"
        order.paid_at = now

        self.db.add(OrderStatusHistory(
            order_id=order.id,
            status=order.status,
            changed_by=user_id,
            note=f"Thanh toán cước {int(order.total_cost or 0):,} đ ({method.upper()}) · Mã GD: {payment.transaction_code}"
        ))
        self.db.commit()
        self.db.refresh(payment)
        return payment

    def mark_cod_collected(self, order: Order, payment: Payment, collected_amount: float, user_id: int, note: Optional[str] = None) -> Payment:
        now = datetime.now()
        payment.collected_amount = round(collected_amount)
        payment.collected_by = user_id
        payment.collected_at = now
        payment.status = "cod_collected"
        if note:
            payment.note = note

        order.payment_status = "cod_collected"
        self.db.add(OrderStatusHistory(
            order_id=order.id,
            status=order.status,
            changed_by=user_id,
            note=f"Tài xế xác nhận đã thu {int(collected_amount):,} đ từ người nhận"
        ))
        self.db.commit()
        self.db.refresh(payment)
        return payment

    def mark_settled(self, order: Order, payment: Payment, user_id: int, note: Optional[str] = None) -> Payment:
        now = datetime.now()
        payment.settlement_code = payment.settlement_code or generate_settlement_code()
        payment.settled_by = user_id
        payment.settled_at = now
        payment.status = "settled"
        if note:
            payment.note = note

        order.payment_status = "settled"
        net_return = compute_net_cod_return(payment)
        self.db.add(OrderStatusHistory(
            order_id=order.id,
            status=order.status,
            changed_by=user_id,
            note=f"Đối soát hoàn tất ({payment.settlement_code}) · Tiền COD hoàn chủ hàng: {int(net_return):,} đ"
        ))
        self.db.commit()
        self.db.refresh(payment)
        return payment
