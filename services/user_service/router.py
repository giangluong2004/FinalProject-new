from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from services.user_service.service import UserService
from services.user_service.schemas import (
    CustomerCreate,
    CustomerUpdate,
    DriverCreate,
    DriverUpdate,
    DriverAvailabilityUpdate,
)

router = APIRouter()


# ── STATS ──

@router.get("/stats")
def get_user_stats(db: Session = Depends(get_db)):
    service = UserService(db)
    return service.get_user_stats()


# ── CUSTOMERS ──

@router.get("/customers")
def get_customers(
    page: int = 1,
    size: int = 10,
    q: Optional[str] = None,
    db: Session = Depends(get_db)
):
    service = UserService(db)
    return service.get_all_customers(page, size, q)


@router.get("/customers/{customer_id}")
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.get_customer_by_id(customer_id)


@router.post("/customers")
def create_customer(data: CustomerCreate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.create_customer(data)


@router.put("/customers/{customer_id}")
def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.update_customer(customer_id, data)


@router.delete("/customers/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.delete_customer(customer_id)


# ── DRIVERS ──

@router.get("/drivers")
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
def get_driver(driver_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.get_driver_by_id(driver_id)


@router.post("/drivers")
def create_driver(data: DriverCreate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.create_driver(data)


@router.put("/drivers/{driver_id}")
def update_driver(driver_id: int, data: DriverUpdate, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.update_driver(driver_id, data)


@router.put("/drivers/{driver_id}/availability")
def toggle_driver_availability(
    driver_id: int,
    data: DriverAvailabilityUpdate,
    db: Session = Depends(get_db)
):
    service = UserService(db)
    return service.toggle_driver_availability(driver_id, data)


@router.delete("/drivers/{driver_id}")
def delete_driver(driver_id: int, db: Session = Depends(get_db)):
    service = UserService(db)
    return service.delete_driver(driver_id)
