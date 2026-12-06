from typing import Optional, List
from sqlalchemy.orm import Session
from services.order_service.repository import OrderRepository
from services.order_service.schemas import OrderCreate, OrderUpdate
from shared.response import success_response, pagination_response
from shared.exceptions import NotFoundException, BadRequestException
from shared.constants import OrderStatus, ShipmentStatus
from shared.utils import generate_order_code


class OrderService:
    def __init__(self, db: Session):
        self.repo = OrderRepository(db)

    def calculate_cost_and_weight(self, items, shipping_type: str = "standard") -> tuple:
        total_weight = 0.0
        for item in items:
            total_weight += (item.weight or 0.0) * (item.quantity or 1)

        # Cước phí: 25.000đ cho 1kg đầu, 5.000đ cho mỗi kg tiếp theo
        base_cost = 25000.0
        extra_weight = max(0.0, total_weight - 1.0)
        weight_fee = extra_weight * 5000.0
        subtotal = base_cost + weight_fee

        # Dịch vụ hỏa tốc tăng 50% phí
        if shipping_type and shipping_type.lower() == "express":
            subtotal *= 1.5

        return round(total_weight, 2), round(subtotal)

    def get_all(
        self,
        page: int = 1,
        size: int = 10,
        customer_id: Optional[int] = None,
        status: Optional[str] = None,
        q: Optional[str] = None,
        order_ids: Optional[List[int]] = None,
    ):
        orders, total = self.repo.get_all(page, size, customer_id, status, q, order_ids=order_ids)
        return pagination_response(orders, total, page, size)

    def get_by_id(self, order_id: int):
        order_dict = self.repo.get_by_id_with_details(order_id)
        if not order_dict:
            raise NotFoundException(detail="Không tìm thấy vận đơn yêu cầu")
        return success_response(order_dict)

    def get_by_code(self, order_code: str):
        if not order_code or not order_code.strip():
            raise BadRequestException(detail="Vui lòng cung cấp mã vận đơn hợp lệ")
        order_dict = self.repo.get_by_code_with_details(order_code.strip())
        if not order_dict:
            raise NotFoundException(detail=f"Không tìm thấy vận đơn có mã {order_code}")
        return success_response(order_dict, "Tra cứu vận đơn thành công")

    def create(self, data: OrderCreate):
        if not data.receiver_name or not data.receiver_name.strip():
            raise BadRequestException(detail="Vui lòng nhập họ tên người nhận")

        if not data.receiver_phone or not data.receiver_phone.strip():
            raise BadRequestException(detail="Vui lòng nhập số điện thoại người nhận")

        if not data.pickup_address or not data.pickup_address.strip():
            raise BadRequestException(detail="Vui lòng nhập địa chỉ lấy hàng")

        if not data.delivery_address or not data.delivery_address.strip():
            raise BadRequestException(detail="Vui lòng nhập địa chỉ giao hàng")

        if not data.items or len(data.items) == 0:
            raise BadRequestException(detail="Vui lòng kê khai ít nhất 1 mặt hàng trong vận đơn")

        for item in data.items:
            if not item.item_name or not item.item_name.strip():
                raise BadRequestException(detail="Tên mặt hàng không được để trống")
            if (item.quantity or 0) <= 0:
                raise BadRequestException(detail="Số lượng mặt hàng phải lớn hơn 0")
            if (item.weight or 0.0) < 0:
                raise BadRequestException(detail="Khối lượng mặt hàng không được âm")

        ship_type = (data.shipping_type or "standard").lower().strip()
        if ship_type not in ("standard", "express"):
            raise BadRequestException(detail="Loại dịch vụ vận chuyển chỉ hỗ trợ 'standard' hoặc 'express'")

        payer = (data.shipping_payer or "sender").lower().strip()
        if payer not in ("sender", "receiver"):
            raise BadRequestException(detail="Người trả cước chỉ hỗ trợ 'sender' hoặc 'receiver'")

        pay_method = (data.payment_method or "cod").lower().strip()
        if pay_method not in ("cod", "bank_qr", "e_wallet"):
            raise BadRequestException(detail="Phương thức thanh toán chỉ hỗ trợ 'cod', 'bank_qr' hoặc 'e_wallet'")

        if (data.cod_amount or 0.0) < 0:
            raise BadRequestException(detail="Tiền thu hộ COD không được âm")

        # Nếu chọn chuyển khoản / ví điện tử thì người gửi thanh toán cước trực tuyến
        if pay_method in ("bank_qr", "e_wallet"):
            payer = "sender"

        data.shipping_type = ship_type
        data.shipping_payer = payer
        data.payment_method = pay_method

        auto_weight, auto_cost = self.calculate_cost_and_weight(
            data.items,
            ship_type,
        )

        # Luôn dùng cước phí tính tại server để tránh giả mạo giá từ phía client
        final_cost = auto_cost

        order_code = generate_order_code()
        order = self.repo.create(data, order_code, final_cost, auto_weight)

        return success_response(
            {
                "id": order.id,
                "order_code": order.order_code,
                "total_cost": order.total_cost,
                "total_weight": order.total_weight,
                "cod_amount": float(order.cod_amount or 0.0),
                "shipping_payer": order.shipping_payer or "sender",
                "payment_method": order.payment_method or "cod",
                "payment_status": order.payment_status or "unpaid",
            },
            "Khởi tạo vận đơn thành công",
        )

    def update(self, order_id: int, data: OrderUpdate):
        order = self.repo.get_by_id(order_id)
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")
        updated = self.repo.update(order, data)
        return success_response({"id": updated.id}, "Cập nhật thông tin vận đơn thành công")

    def confirm(
        self,
        order_id: int,
        user_id: Optional[int] = None,
        note: Optional[str] = None,
    ):
        order = self.repo.get_by_id(order_id)
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")

        st = order.status.value if hasattr(order.status, "value") else str(order.status)
        st_clean = st.lower()

        if st_clean == OrderStatus.CONFIRMED.value:
            raise BadRequestException(detail="Đơn hàng này đã được xác nhận trước đó")

        if st_clean != OrderStatus.PENDING.value:
            raise BadRequestException(
                detail=f"Không thể xác nhận đơn hàng đang ở trạng thái {st_clean}"
            )

        confirmed = self.repo.process_order(
            order=order,
            status=OrderStatus.CONFIRMED,
            user_id=user_id,
            note=note or "Đơn hàng đã được xác nhận",
        )
        return success_response(
            {
                "id": confirmed.id,
                "order_code": confirmed.order_code,
                "status": OrderStatus.CONFIRMED.value,
            },
            "Xác nhận đơn hàng thành công",
        )

    def cancel(self, order_id: int, user_id: Optional[int] = None):
        order = self.repo.get_by_id(order_id)
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")

        st = order.status.value if hasattr(order.status, "value") else str(order.status)
        st_clean = st.lower()

        if st_clean in [OrderStatus.PICKING_UP.value, OrderStatus.SHIPPING.value, OrderStatus.DELIVERED.value]:
            raise BadRequestException(
                detail="Đơn hàng đang lấy hàng, đang vận chuyển hoặc đã giao thành công, không thể hủy"
            )

        if st_clean == OrderStatus.CANCELLED.value:
            raise BadRequestException(detail="Đơn hàng này đã bị hủy trước đó")

        from database.models.shipment import Shipment
        from database.models.user import Driver
        shipment = self.repo.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        if shipment:
            sh_st = shipment.status.value if hasattr(shipment.status, "value") else str(shipment.status)
            if sh_st.lower() != ShipmentStatus.WAITING.value:
                raise BadRequestException(
                    detail="Chuyến hàng đã bắt đầu luân chuyển, không thể hủy đơn hàng"
                )
            if shipment.driver_id:
                drv = self.repo.db.query(Driver).filter(Driver.id == shipment.driver_id).first()
                if drv:
                    drv.is_available = True
            self.repo.db.delete(shipment)

        cancelled = self.repo.cancel_order(order, user_id)
        return success_response(
            {"id": cancelled.id, "status": "cancelled"},
            "Đã hủy đơn hàng thành công",
        )

    def delete(self, order_id: int):
        order = self.repo.get_by_id(order_id)
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")

        st = order.status.value if hasattr(order.status, "value") else str(order.status)
        if st.lower() not in [OrderStatus.PENDING.value, OrderStatus.CANCELLED.value]:
            raise BadRequestException(
                detail="Chỉ có thể xóa đơn hàng ở trạng thái chờ xác nhận hoặc đã hủy"
            )

        self.repo.delete(order)
        return success_response(message="Xóa vận đơn thành công")

    def get_stats(self, customer_id: Optional[int] = None, order_ids: Optional[List[int]] = None):
        stats = self.repo.get_stats(customer_id, order_ids=order_ids)
        return success_response(stats, "Thống kê vận đơn")
