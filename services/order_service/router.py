from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database.connection import get_db
from services.order_service.service import OrderService
from services.order_service.schemas import OrderCreate, OrderUpdate

router = APIRouter()


@router.get("")
@router.get("/")
def get_orders(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.get_all(page, size, customer_id, status, q)


@router.get("/stats")
def get_order_stats(
    customer_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.get_stats(customer_id)


@router.get("/{order_id}")
def get_order(order_id: int, db: Session = Depends(get_db)):
    service = OrderService(db)
    return service.get_by_id(order_id)


@router.post("")
@router.post("/")
def create_order(data: OrderCreate, db: Session = Depends(get_db)):
    service = OrderService(db)
    return service.create(data)


@router.post("/{order_id}/cancel")
def cancel_order(
    order_id: int,
    user_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.cancel(order_id, user_id)


@router.put("/{order_id}")
def update_order(
    order_id: int,
    data: OrderUpdate,
    db: Session = Depends(get_db)
):
    service = OrderService(db)
    return service.update(order_id, data)


@router.delete("/{order_id}")
def delete_order(order_id: int, db: Session = Depends(get_db)):
    service = OrderService(db)
    return service.delete(order_id)
