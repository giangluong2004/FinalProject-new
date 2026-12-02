from typing import Optional
from sqlalchemy.orm import Session
from services.order_service.repository import OrderRepository
from services.order_service.schemas import OrderCreate, OrderUpdate
from shared.response import success_response, pagination_response
from shared.exceptions import NotFoundException, BadRequestException
from shared.constants import OrderStatus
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
    ):
        orders, total = self.repo.get_all(page, size, customer_id, status, q)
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

        auto_weight, auto_cost = self.calculate_cost_and_weight(
            data.items,
            data.shipping_type or "standard",
        )

        final_cost = data.total_cost if (data.total_cost and data.total_cost > 0) else auto_cost

        order_code = generate_order_code()
        order = self.repo.create(data, order_code, final_cost, auto_weight)

        return success_response(
            {
                "id": order.id,
                "order_code": order.order_code,
                "total_cost": order.total_cost,
                "total_weight": order.total_weight,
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

        if st_clean in [OrderStatus.SHIPPING.value, OrderStatus.DELIVERED.value]:
            raise BadRequestException(
                detail="Đơn hàng đang vận chuyển hoặc đã giao thành công, không thể hủy"
            )

        if st_clean == OrderStatus.CANCELLED.value:
            raise BadRequestException(detail="Đơn hàng này đã bị hủy trước đó")

        cancelled = self.repo.cancel_order(order, user_id)
        return success_response(
            {"id": cancelled.id, "status": "cancelled"},
            "Đã hủy đơn hàng thành công",
        )

    def delete(self, order_id: int):
        order = self.repo.get_by_id(order_id)
        if not order:
            raise NotFoundException(detail="Không tìm thấy vận đơn")
        self.repo.delete(order)
        return success_response(message="Xóa vận đơn thành công")

    def get_stats(self, customer_id: Optional[int] = None):
        stats = self.repo.get_stats(customer_id)
        return success_response(stats, "Thống kê vận đơn")
