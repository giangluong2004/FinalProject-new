from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from shared.constants import ShipmentStatus


# ── Requests ──

class ShipmentCreate(BaseModel):
    order_id: int
    driver_id: Optional[int] = None
    route_id: Optional[int] = None
    initial_location: Optional[str] = "Điểm tiếp nhận đơn hàng"
    note: Optional[str] = None


class ShipmentAssignUpdate(BaseModel):
    driver_id: int
    route_id: Optional[int] = None
    note: Optional[str] = None


class ShipmentStatusUpdate(BaseModel):
    status: ShipmentStatus
    location: Optional[str] = None
    note: Optional[str] = None


class TrackingCreate(BaseModel):
    shipment_id: int
    location: str
    note: Optional[str] = None


class RouteCreate(BaseModel):
    name: str
    from_warehouse_id: Optional[int] = None
    to_warehouse_id: Optional[int] = None
    distance: Optional[float] = None
    estimated_hours: Optional[float] = None


class WarehouseCreate(BaseModel):
    name: str
    address: str
    phone: Optional[str] = None
    capacity: Optional[int] = None


# ── Responses ──

class DriverBrief(BaseModel):
    id: int
    full_name: str
    phone: str
    license_plate: Optional[str] = None
    vehicle_type: Optional[str] = None
    is_available: Optional[bool] = True

    class Config:
        from_attributes = True


class RouteBrief(BaseModel):
    id: int
    name: str
    from_warehouse_id: Optional[int] = None
    to_warehouse_id: Optional[int] = None
    distance: Optional[float] = None
    estimated_hours: Optional[float] = None

    class Config:
        from_attributes = True


class WarehouseResponse(BaseModel):
    id: int
    name: str
    address: str
    phone: Optional[str] = None
    capacity: Optional[int] = None

    class Config:
        from_attributes = True


class OrderBrief(BaseModel):
    id: int
    order_code: str
    customer_id: int
    receiver_name: str
    receiver_phone: str
    pickup_address: str
    delivery_address: str
    status: str
    total_weight: Optional[float] = 0.0
    total_cost: Optional[float] = 0.0
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TrackingItemResponse(BaseModel):
    id: int
    shipment_id: int
    location: str
    note: Optional[str] = None
    timestamp: Optional[datetime] = None

    class Config:
        from_attributes = True


class ShipmentDetailResponse(BaseModel):
    id: int
    shipment_code: str
    order_id: int
    driver_id: Optional[int] = None
    route_id: Optional[int] = None
    status: str
    picked_up_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    order: Optional[OrderBrief] = None
    driver: Optional[DriverBrief] = None
    route: Optional[RouteBrief] = None

    class Config:
        from_attributes = True


class TrackingDetailResponse(BaseModel):
    order: Optional[OrderBrief] = None
    shipment: Optional[ShipmentDetailResponse] = None
    driver: Optional[DriverBrief] = None
    route: Optional[RouteBrief] = None
    timeline: List[TrackingItemResponse] = []
    current_status: str
    current_step: int
    status_label: str
