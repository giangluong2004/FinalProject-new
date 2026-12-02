from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database.connection import get_db
from database.models.user import User
from services.user_service.service import UserService
from shared.constants import UserRole
from shared.dependencies import get_current_user, require_admin
from shared.exceptions import ForbiddenException
from services.user_service.schemas import (
    CustomerCreate,
    CustomerUpdate,
    DriverCreate,
    DriverUpdate,
    DriverAvailabilityUpdate,
)

router = APIRouter()


def _get_role(user: User) -> str:
    return user.role.value if hasattr(user.role, "value") else str(user.role)


# ── STATS ──

@router.get("/stats", dependencies=[Depends(require_admin)])
def get_user_stats(db: Session = Depends(get_db)):
    service = UserService(db)
    return service.get_user_stats()


# ── CUSTOMERS ──

@router.get("/customers", dependencies=[Depends(require_admin)])
def get_customers(
    page: int = 1,
    size: int = 10,
    q: Optional[str] = None,
    db: Session = Depends(get_db)
):
    service = UserService(db)
    return service.get_all_customers(page, size, q)


@router.get("/customers/search", dependencies=[Depends(require_admin)])
def search_customers(
    phone: str = Query(..., min_length=1, description="Số điện thoại khách hàng"),
    db: Session = Depends(get_db),
):
    service = UserService(db)
    return service.search_customers_by_phone(phone)


@router.get("/customers/{customer_id}")
def get_customer(
    customer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    res = service.get_customer_by_id(customer_id)
    role_val = _get_role(current_user)

    if role_val != UserRole.ADMIN.value:
        if res.get("data", {}).get("user_id") != current_user.id:
            raise ForbiddenException(detail="Bạn không có quyền xem thông tin khách hàng này")

    return res


@router.post("/customers", dependencies=[Depends(require_admin)])
def create_customer(data: CustomerCreate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.create_customer(data)


@router.put("/customers/{customer_id}")
def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    role_val = _get_role(current_user)

    if role_val != UserRole.ADMIN.value:
        existing = service.get_customer_by_id(customer_id)
        if existing.get("data", {}).get("user_id") != current_user.id:
            raise ForbiddenException(detail="Bạn chỉ có thể cập nhật thông tin của chính mình")

    return service.update_customer(customer_id, data)


@router.delete("/customers/{customer_id}", dependencies=[Depends(require_admin)])
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.delete_customer(customer_id)


# ── DRIVERS ──

@router.get("/drivers", dependencies=[Depends(require_admin)])
def get_drivers(
    page: int = 1,
    size: int = 10,
    q: Optional[str] = None,
    is_available: Optional[bool] = None,
    vehicle_type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    service = UserService(db)
    return service.get_all_drivers(page, size, q, is_available, vehicle_type)


@router.get("/drivers/{driver_id}")
def get_driver(
    driver_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    res = service.get_driver_by_id(driver_id)
    role_val = _get_role(current_user)

    if role_val != UserRole.ADMIN.value:
        if role_val != UserRole.DRIVER.value or res.get("data", {}).get("user_id") != current_user.id:
            raise ForbiddenException(detail="Bạn không có quyền xem thông tin tài xế này")

    return res


@router.post("/drivers", dependencies=[Depends(require_admin)])
def create_driver(data: DriverCreate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.create_driver(data)


@router.put("/drivers/{driver_id}")
def update_driver(
    driver_id: int,
    data: DriverUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    role_val = _get_role(current_user)

    if role_val != UserRole.ADMIN.value:
        existing = service.get_driver_by_id(driver_id)
        if role_val != UserRole.DRIVER.value or existing.get("data", {}).get("user_id") != current_user.id:
            raise ForbiddenException(detail="Bạn không có quyền cập nhật thông tin tài xế này")

    return service.update_driver(driver_id, data)


@router.put("/drivers/{driver_id}/availability")
def toggle_driver_availability(
    driver_id: int,
    data: DriverAvailabilityUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = UserService(db)
    role_val = _get_role(current_user)

    if role_val != UserRole.ADMIN.value:
        existing = service.get_driver_by_id(driver_id)
        if role_val != UserRole.DRIVER.value or existing.get("data", {}).get("user_id") != current_user.id:
            raise ForbiddenException(detail="Bạn chỉ có thể đổi trạng thái nhận chuyến của chính mình")

    return service.toggle_driver_availability(driver_id, data)


@router.delete("/drivers/{driver_id}", dependencies=[Depends(require_admin)])
def delete_driver(driver_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.delete_driver(driver_id)