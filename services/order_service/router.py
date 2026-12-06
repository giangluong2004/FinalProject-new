from typing import Optional, List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database.connection import get_db
from services.order_service.service import OrderService
from database.models.user import User, Driver
from database.models.shipment import Shipment
from shared.constants import UserRole
from shared.dependencies import get_current_user, require_admin
from shared.exceptions import ForbiddenException
from services.order_service.schemas import OrderCreate, OrderUpdate

router = APIRouter()


def _get_role(user: User) -> str:
    return user.role.value if hasattr(user.role, "value") else str(user.role)


def _get_driver_order_ids(db: Session, user_id: int) -> List[int]:
    driver = db.query(Driver).filter(Driver.user_id == user_id).first()
    if not driver:
        return []
    rows = db.query(Shipment.order_id).filter(Shipment.driver_id == driver.id).all()
    return [r[0] for r in rows]


@router.get("")
@router.get("/")
def get_orders(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    status: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    customer_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.CUSTOMER.value:
        return service.get_all(page, size, customer_id=current_user.id, status=status, q=q)

    if role_val == UserRole.DRIVER.value:
        assigned_ids = _get_driver_order_ids(db, current_user.id)
        return service.get_all(page, size, status=status, q=q, order_ids=assigned_ids)

    return service.get_all(page, size, customer_id=customer_id, status=status, q=q)


@router.get("/stats")
def get_order_stats(
    customer_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.CUSTOMER.value:
        customer_id = current_user.id
        return service.get_stats(customer_id)

    if role_val == UserRole.DRIVER.value:
        assigned_ids = _get_driver_order_ids(db, current_user.id)
        return service.get_stats(order_ids=assigned_ids)

    return service.get_stats(customer_id)


@router.get("/code/{order_code}")
def get_order_by_code(order_code: str, db: Session = Depends(get_db)):
    """Tra cứu chi tiết vận đơn theo mã đơn hàng (VD: VD202611...)"""
    service = OrderService(db)
    return service.get_by_code(order_code)


@router.get("/{order_id}")
def get_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    res = service.get_by_id(order_id)
    role_val = _get_role(current_user)

    if role_val == UserRole.CUSTOMER.value:
        order_data = res.get("data", {})
        if order_data.get("customer_id") != current_user.id:
            raise ForbiddenException(detail="Bạn không có quyền xem đơn hàng này")
    elif role_val == UserRole.DRIVER.value:
        assigned_ids = _get_driver_order_ids(db, current_user.id)
        if order_id not in assigned_ids:
            raise ForbiddenException(detail="Bạn chỉ có quyền xem đơn hàng thuộc chuyến được phân công cho mình")

    return res


@router.post("")
@router.post("/")
def create_order(
    data: OrderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.DRIVER.value:
        raise ForbiddenException(detail="Tài xế không có quyền tạo vận đơn mới")

    if role_val == UserRole.CUSTOMER.value:
        data.customer_id = current_user.id

    return service.create(data)


@router.post("/{order_id}/cancel")
def cancel_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.CUSTOMER.value:
        order_res = service.get_by_id(order_id)
        if order_res.get("data", {}).get("customer_id") != current_user.id:
            raise ForbiddenException(detail="Bạn chỉ có thể hủy đơn hàng của chính mình")
    elif role_val != UserRole.ADMIN.value:
        raise ForbiddenException(detail="Bạn không có quyền hủy đơn hàng này")

    return service.cancel(order_id, current_user.id)


@router.put("/{order_id}", dependencies=[Depends(require_admin)])
def update_order(
    order_id: int,
    data: OrderUpdate,
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.update(order_id, data)


@router.delete("/{order_id}", dependencies=[Depends(require_admin)])
def delete_order(order_id: int, db: Session = Depends(get_db)):
    service = OrderService(db)
    return service.delete(order_id)


@router.post("/{order_id}/confirm")
def confirm_order(
    order_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.confirm(order_id, user_id=current_user.id)