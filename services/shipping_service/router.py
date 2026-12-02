from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from database.models.user import User, Driver
from services.shipping_service.service import ShippingService
from shared.constants import UserRole
from shared.dependencies import get_current_user, require_admin
from shared.exceptions import ForbiddenException
from services.shipping_service.schemas import (
    ShipmentCreate,
    ShipmentAssignUpdate,
    ShipmentStatusUpdate,
    TrackingCreate,
    RouteCreate,
    WarehouseCreate,
)

router = APIRouter()


def _get_role(user: User) -> str:
    return user.role.value if hasattr(user.role, "value") else str(user.role)


def _get_driver_id(db: Session, user_id: int) -> Optional[int]:
    driver = db.query(Driver).filter(Driver.user_id == user_id).first()
    return driver.id if driver else None


# ── Shipments ──

@router.get("/shipments/stats", dependencies=[Depends(require_admin)])
def get_shipping_stats(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_shipping_stats()


@router.get("/shipments/unassigned-orders", dependencies=[Depends(require_admin)])
def get_unassigned_orders(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_unassigned_orders()


@router.get("/shipments")
def get_shipments(
    page: int = 1,
    size: int = 10,
    status: Optional[str] = None,
    q: Optional[str] = None,
    driver_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = ShippingService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.CUSTOMER.value:
        raise ForbiddenException(detail="Khách hàng không có quyền xem danh sách điều phối vận chuyển")

    if role_val == UserRole.DRIVER.value:
        my_driver_id = _get_driver_id(db, current_user.id)
        if not my_driver_id:
            return {
                "status": True,
                "message": "Thành công",
                "data": [],
                "pagination": {"total": 0, "page": page, "size": size, "total_pages": 1}
            }
        return service.get_all_shipments(page, size, status, q, driver_id=my_driver_id)

    return service.get_all_shipments(page, size, status, q, driver_id)


@router.post("/shipments", dependencies=[Depends(require_admin)])
def create_shipment(data: ShipmentCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_shipment(data)


@router.get("/shipments/{shipment_id}")
def get_shipment(
    shipment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = ShippingService(db)
    res = service.get_shipment_by_id(shipment_id)
    role_val = _get_role(current_user)
    data = res.get("data", {})

    if role_val == UserRole.CUSTOMER.value:
        order_info = data.get("order") or {}
        if order_info.get("customer_id") != current_user.id:
            raise ForbiddenException(detail="Bạn không có quyền xem chuyến hàng này")
    elif role_val == UserRole.DRIVER.value:
        my_driver_id = _get_driver_id(db, current_user.id)
        if not my_driver_id or data.get("driver_id") != my_driver_id:
            raise ForbiddenException(detail="Bạn chỉ có quyền xem chuyến hàng được giao cho mình")

    return res


@router.put("/shipments/{shipment_id}/assign", dependencies=[Depends(require_admin)])
def assign_shipment(shipment_id: int, data: ShipmentAssignUpdate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.assign_shipment(shipment_id, data)


@router.put("/shipments/{shipment_id}/status")
def update_shipment_status(
    shipment_id: int,
    data: ShipmentStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = ShippingService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.DRIVER.value:
        my_driver_id = _get_driver_id(db, current_user.id)
        shipment_res = service.get_shipment_by_id(shipment_id)
        if not my_driver_id or shipment_res.get("data", {}).get("driver_id") != my_driver_id:
            raise ForbiddenException(detail="Bạn chỉ có quyền cập nhật chuyến hàng được giao cho mình")
    elif role_val != UserRole.ADMIN.value:
        raise ForbiddenException(detail="Bạn không có quyền cập nhật trạng thái vận chuyển")

    return service.update_status(shipment_id, data)


# ── Tracking ──

@router.get("/tracking/{code}")
def track_code(code: str, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.track_order_or_shipment(code)


@router.post("/tracking")
def add_tracking(
    data: TrackingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    service = ShippingService(db)
    role_val = _get_role(current_user)

    if role_val == UserRole.DRIVER.value:
        my_driver_id = _get_driver_id(db, current_user.id)
        shipment_res = service.get_shipment_by_id(data.shipment_id)
        if not my_driver_id or shipment_res.get("data", {}).get("driver_id") != my_driver_id:
            raise ForbiddenException(detail="Bạn chỉ có quyền cập nhật mốc lộ trình cho chuyến của mình")
    elif role_val != UserRole.ADMIN.value:
        raise ForbiddenException(detail="Bạn không có quyền thêm mốc lộ trình")

    return service.add_tracking(data)


# ── Routes & Warehouses & Drivers ──

@router.get("/routes", dependencies=[Depends(get_current_user)])
def get_routes(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_routes()


@router.post("/routes", dependencies=[Depends(require_admin)])
def create_route(data: RouteCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_route(data)


@router.get("/warehouses", dependencies=[Depends(get_current_user)])
def get_warehouses(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_warehouses()


@router.post("/warehouses", dependencies=[Depends(require_admin)])
def create_warehouse(data: WarehouseCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_warehouse(data)


@router.get("/drivers", dependencies=[Depends(require_admin)])
def get_drivers(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_available_drivers()