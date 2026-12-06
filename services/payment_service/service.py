from typing import Optional, List
from sqlalchemy.orm import Session
from database.models.order import Order
from database.models.payment import Payment
from database.models.shipment import Shipment
from database.models.user import Driver
from shared.constants import OrderStatus
from shared.exceptions import NotFoundException, BadRequestException, ForbiddenException
from shared.response import success_response, pagination_response
from services.payment_service.repository import PaymentRepository, compute_net_cod_return
from services.payment_service.schemas import PayOrderRequest, CollectCodRequest, SettleCodRequest


def _serialize_payment(payment: Payment, order: Order, shipment: Optional[Shipment] = None) -> dict:
    ost = order.status.value if hasattr(order.status, "value") else str(order.status)
    return {
        "id": payment.id,
        "transaction_code": payment.transaction_code,
        "settlement_code": payment.settlement_code,
        "order_id": order.id,
        "order_code": order.order_code,
        "customer_id": order.customer_id,
        "order_status": ost,
        "receiver_name": order.receiver_name,
        "receiver_phone": order.receiver_phone,
        "delivery_address": order.delivery_address,
        "shipping_type": order.shipping_type or "standard",
        "shipping_payer": payment.shipping_payer or "sender",
        "payment_method": payment.payment_method or "cod",
        "payment_status": payment.status or "unpaid",
        "shipping_fee": float(payment.shipping_fee or 0.0),
        "cod_amount": float(payment.cod_amount or 0.0),
        "amount_paid": float(payment.amount_paid or 0.0),
        "driver_collect_amount": float(payment.driver_collect_amount or 0.0),
        "collected_amount": float(payment.collected_amount or 0.0),
        "net_cod_return": compute_net_cod_return(payment),
        "bank_name": payment.bank_name,
        "bank_account": payment.bank_account,
        "bank_account_name": payment.bank_account_name,
        "transfer_content": payment.transfer_content or f"TT {order.order_code}",
        "qr_payload": f"VIETQR|MBB|{payment.bank_account}|{int(payment.shipping_fee or 0)}|TT {order.order_code}",
        "paid_at": payment.paid_at,
        "collected_at": payment.collected_at,
        "settled_at": payment.settled_at,
        "shipment_code": shipment.shipment_code if shipment else None,
        "note": payment.note,
        "created_at": payment.created_at,
    }


class PaymentService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = PaymentRepository(db)

    def _get_driver_order_ids(self, user_id: int) -> List[int]:
        driver = self.db.query(Driver).filter(Driver.user_id == user_id).first()
        if not driver:
            return []
        rows = self.db.query(Shipment.order_id).filter(Shipment.driver_id == driver.id).all()
        return [r[0] for r in rows]

    def _assert_order_access(self, order: Order, user_id: int, role: str):
        if role == "admin":
            return
        if role == "customer" and order.customer_id == user_id:
            return
        if role == "driver":
            assigned = self._get_driver_order_ids(user_id)
            if order.id in assigned:
                return
        raise ForbiddenException(detail="Bạn không có quyền truy cập thông tin thanh toán của đơn hàng này")

    def get_stats(self, user_id: int, role: str):
        if role == "customer":
            data = self.repo.get_stats(customer_id=user_id)
        elif role == "driver":
            data = self.repo.get_stats(order_ids=self._get_driver_order_ids(user_id))
        else:
            data = self.repo.get_stats()
        return success_response(data)

    def get_all(
        self,
        user_id: int,
        role: str,
        page: int = 1,
        size: int = 10,
        status: Optional[str] = None,
        method: Optional[str] = None,
        q: Optional[str] = None,
    ):
        customer_id = user_id if role == "customer" else None
        order_ids = self._get_driver_order_ids(user_id) if role == "driver" else None
        rows, total = self.repo.get_all(page, size, status, method, q, customer_id=customer_id, order_ids=order_ids)

        shipment_map = {}
        if rows:
            oids = [o.id for _, o in rows]
            for s in self.db.query(Shipment).filter(Shipment.order_id.in_(oids)).all():
                shipment_map[s.order_id] = s

        items = [_serialize_payment(p, o, shipment_map.get(o.id)) for p, o in rows]
        return pagination_response(items, total, page, size)

    def get_by_order(self, order_id: int, user_id: int, role: str):
        order = self.db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn yêu cầu")
        self._assert_order_access(order, user_id, role)
        payment = self.repo.ensure_payment_for_order(order)
        shipment = self.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        return success_response(_serialize_payment(payment, order, shipment))

    def pay_order(self, data: PayOrderRequest, user_id: int, role: str):
        method = (data.payment_method or "bank_qr").lower().strip()
        if method not in ("bank_qr", "e_wallet"):
            raise BadRequestException(detail="Thanh toán trực tuyến chỉ hỗ trợ 'bank_qr' hoặc 'e_wallet'")

        order = self.db.query(Order).filter(Order.id == data.order_id).first()
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn cần thanh toán")
        if role != "admin" and order.customer_id != user_id:
            raise ForbiddenException(detail="Bạn chỉ có thể thanh toán cho vận đơn của mình")

        ost = (order.status.value if hasattr(order.status, "value") else str(order.status)).lower()
        if ost == OrderStatus.CANCELLED.value:
            raise BadRequestException(detail="Đơn hàng đã hủy, không thể thanh toán")

        payment = self.repo.ensure_payment_for_order(order)
        if payment.status in ("paid", "settled"):
            raise BadRequestException(detail="Đơn hàng này đã được thanh toán cước phí trước đó")

        updated = self.repo.mark_paid(order, payment, method, user_id, data.note)
        shipment = self.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        return success_response(_serialize_payment(updated, order, shipment), "Thanh toán cước vận chuyển thành công!")

    def collect_cod(self, order_id: int, data: CollectCodRequest, user_id: int, role: str):
        if role not in ("admin", "driver"):
            raise ForbiddenException(detail="Chỉ Tài xế hoặc Quản trị viên mới có quyền xác nhận thu tiền COD")

        order = self.db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")
        if role == "driver":
            assigned = self._get_driver_order_ids(user_id)
            if order.id not in assigned:
                raise ForbiddenException(detail="Bạn chỉ có thể xác nhận thu tiền cho chuyến hàng được giao cho mình")

        ost = (order.status.value if hasattr(order.status, "value") else str(order.status)).lower()
        if ost in (OrderStatus.PENDING.value, OrderStatus.CANCELLED.value):
            raise BadRequestException(detail="Chỉ xác nhận thu tiền khi đơn đang giao hoặc đã giao thành công")

        payment = self.repo.ensure_payment_for_order(order)
        if payment.status in ("cod_collected", "settled"):
            raise BadRequestException(detail="Khoản thu hộ của đơn này đã được xác nhận trước đó")

        expected = float(payment.driver_collect_amount or 0.0)
        amount = float(data.collected_amount) if data.collected_amount is not None else expected
        if amount < 0:
            raise BadRequestException(detail="Số tiền thu không hợp lệ")

        updated = self.repo.mark_cod_collected(order, payment, amount, user_id, data.note)
        shipment = self.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        return success_response(_serialize_payment(updated, order, shipment), "Đã ghi nhận thu tiền mặt từ người nhận!")

    def settle_cod(self, order_id: int, data: SettleCodRequest, user_id: int):
        order = self.db.query(Order).filter(Order.id == order_id).first()
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")

        payment = self.repo.ensure_payment_for_order(order)
        if payment.status == "settled":
            raise BadRequestException(detail="Đơn hàng này đã được đối soát hoàn tất trước đó")
        if payment.status not in ("cod_collected", "paid"):
            raise BadRequestException(detail="Cần xác nhận tài xế đã thu tiền trước khi đối soát hoàn COD")

        updated = self.repo.mark_settled(order, payment, user_id, data.note)
        shipment = self.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        return success_response(_serialize_payment(updated, order, shipment), "Đối soát & hoàn trả COD thành công!")
