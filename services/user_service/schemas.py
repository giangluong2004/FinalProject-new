from pydantic import BaseModel
from typing import Optional
from datetime import datetime


# ── Customer Schemas ──

class CustomerCreate(BaseModel):
    user_id: Optional[int] = None
    full_name: str
    phone: str
    address: Optional[str] = None
    username: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = "123456"


class CustomerUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class CustomerResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    phone: str
    address: Optional[str] = None
    username: Optional[str] = None
    email: Optional[str] = None
    created_at: Optional[datetime] = None
    order_count: Optional[int] = 0

    class Config:
        from_attributes = True


# ── Driver Schemas ──

class DriverCreate(BaseModel):
    user_id: Optional[int] = None
    full_name: str
    phone: str
    license_plate: Optional[str] = None
    vehicle_type: Optional[str] = None
    username: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = "123456"
    is_available: Optional[bool] = True


class DriverUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    license_plate: Optional[str] = None
    vehicle_type: Optional[str] = None
    is_available: Optional[bool] = None


class DriverAvailabilityUpdate(BaseModel):
    is_available: bool


class DriverResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    phone: str
    license_plate: Optional[str] = None
    vehicle_type: Optional[str] = None
    is_available: bool
    username: Optional[str] = None
    email: Optional[str] = None
    created_at: Optional[datetime] = None
    shipment_count: Optional[int] = 0

    class Config:
        from_attributes = True


# ── User Stats Schema ──

class UserStatsResponse(BaseModel):
    total_users: int
    total_customers: int
    total_drivers: int
    available_drivers: int
    busy_drivers: int
