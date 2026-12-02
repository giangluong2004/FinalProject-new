from typing import Any, List, Optional
from sqlalchemy.orm import Session
from services.user_service.repository import UserRepository
from services.user_service.schemas import (
    CustomerCreate,
    CustomerUpdate,
    DriverCreate,
    DriverUpdate,
    DriverAvailabilityUpdate,
)
from shared.response import success_response, pagination_response
from shared.exceptions import NotFoundException, BadRequestException


class UserService:
    def __init__(self, db: Session):
        self.repo = UserRepository(db)

    # ── CUSTOMERS ──

    def get_all_customers(self, page: int = 1, size: int = 10, q: Optional[str] = None):
        customers, total = self.repo.get_customers(page, size, q)
        return pagination_response(customers, total, page, size)

    def get_customer_by_id(self, customer_id: int):
        customer = self.repo.get_customer_by_id(customer_id)
        if not customer:
            raise NotFoundException(detail="Không tìm thấy khách hàng yêu cầu")
        return success_response(customer)

    def search_customers_by_phone(self, phone: str) -> List[Any]:
        clean_phone = (phone or "").strip()
        if not clean_phone:
            raise BadRequestException(detail="Vui lòng nhập số điện thoại cần tìm")
        customers = self.repo.search_customers_by_phone(clean_phone)
        return success_response(customers, f"Tìm thấy {len(customers)} khách hàng")

    def create_customer(self, data: CustomerCreate):
        if not data.full_name or not data.full_name.strip():
            raise BadRequestException(detail="Vui lòng nhập họ tên khách hàng")
        if not data.phone or not data.phone.strip():
            raise BadRequestException(detail="Vui lòng nhập số điện thoại")

        customer = self.repo.create_customer(data)
        return success_response({"id": customer.id}, "Thêm khách hàng thành công")

    def update_customer(self, customer_id: int, data: CustomerUpdate):
        updated = self.repo.update_customer(customer_id, data)
        if not updated:
            raise NotFoundException(detail="Không tìm thấy khách hàng để cập nhật")
        return success_response(updated, "Cập nhật thông tin khách hàng thành công")

    def delete_customer(self, customer_id: int):
        success = self.repo.delete_customer(customer_id)
        if not success:
            raise NotFoundException(detail="Không tìm thấy khách hàng để xóa")
        return success_response(None, "Đã xóa khách hàng thành công")

    # ── DRIVERS ──

    def get_all_drivers(
        self,
        page: int = 1,
        size: int = 10,
        q: Optional[str] = None,
        is_available: Optional[bool] = None,
        vehicle_type: Optional[str] = None,
    ):
        drivers, total = self.repo.get_drivers(page, size, q, is_available, vehicle_type)
        return pagination_response(drivers, total, page, size)

    def get_driver_by_id(self, driver_id: int):
        driver = self.repo.get_driver_by_id(driver_id)
        if not driver:
            raise NotFoundException(detail="Không tìm thấy tài xế yêu cầu")
        return success_response(driver)

    def create_driver(self, data: DriverCreate):
        if not data.full_name or not data.full_name.strip():
            raise BadRequestException(detail="Vui lòng nhập họ tên tài xế")
        if not data.phone or not data.phone.strip():
            raise BadRequestException(detail="Vui lòng nhập số điện thoại tài xế")

        driver = self.repo.create_driver(data)
        return success_response({"id": driver.id}, "Thêm tài xế thành công")

    def update_driver(self, driver_id: int, data: DriverUpdate):
        updated = self.repo.update_driver(driver_id, data)
        if not updated:
            raise NotFoundException(detail="Không tìm thấy tài xế để cập nhật")
        return success_response(updated, "Cập nhật thông tin tài xế thành công")

    def toggle_driver_availability(self, driver_id: int, data: DriverAvailabilityUpdate):
        updated = self.repo.update_driver_availability(driver_id, data.is_available)
        if not updated:
            raise NotFoundException(detail="Không tìm thấy tài xế")
        status_text = "sẵn sàng nhận chuyến" if data.is_available else "tạm bận"
        return success_response(updated, f"Đã chuyển trạng thái tài xế sang {status_text}")

    def delete_driver(self, driver_id: int):
        success = self.repo.delete_driver(driver_id)
        if not success:
            raise NotFoundException(detail="Không tìm thấy tài xế để xóa")
        return success_response(None, "Đã xóa tài xế thành công")

    # ── STATS ──

    def get_user_stats(self):
        stats = self.repo.get_user_stats()
        return success_response(stats, "Lấy thống kê người dùng thành công")