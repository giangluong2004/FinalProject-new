from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from services.shipping_service.service import ShippingService
from services.shipping_service.schemas import (
    ShipmentCreate,
    ShipmentAssignUpdate,
    ShipmentStatusUpdate,
    TrackingCreate,
    RouteCreate,
    WarehouseCreate,
)

router = APIRouter()


# ── Shipments ──

@router.get("/shipments/stats")
def get_shipping_stats(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_shipping_stats()


@router.get("/shipments/unassigned-orders")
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
    db: Session = Depends(get_db)
):
    service = ShippingService(db)
    return service.get_all_shipments(page, size, status, q, driver_id)


@router.post("/shipments")
def create_shipment(data: ShipmentCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_shipment(data)


@router.get("/shipments/{shipment_id}")
def get_shipment(shipment_id: int, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_shipment_by_id(shipment_id)


@router.put("/shipments/{shipment_id}/assign")
def assign_shipment(shipment_id: int, data: ShipmentAssignUpdate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.assign_shipment(shipment_id, data)


@router.put("/shipments/{shipment_id}/status")
def update_shipment_status(shipment_id: int, data: ShipmentStatusUpdate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.update_status(shipment_id, data)


# ── Tracking ──

@router.get("/tracking/{code}")
def track_code(code: str, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.track_order_or_shipment(code)


@router.post("/tracking")
def add_tracking(data: TrackingCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.add_tracking(data)


# ── Routes & Warehouses & Drivers ──

@router.get("/routes")
def get_routes(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_routes()


@router.post("/routes")
def create_route(data: RouteCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_route(data)


@router.get("/warehouses")
def get_warehouses(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_warehouses()


@router.post("/warehouses")
def create_warehouse(data: WarehouseCreate, db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.create_warehouse(data)


@router.get("/drivers")
def get_drivers(db: Session = Depends(get_db)):
    service = ShippingService(db)
    return service.get_available_drivers()
