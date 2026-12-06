from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database.connection import get_db
from database.models.user import User
from shared.dependencies import get_current_user, require_admin
from services.payment_service.service import PaymentService
from services.payment_service.schemas import PayOrderRequest, CollectCodRequest, SettleCodRequest

router = APIRouter()


def _get_role(user: User) -> str:
    return (user.role.value if hasattr(user.role, "value") else str(user.role)).lower()


@router.get("/stats")
def get_payment_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).get_stats(current_user.id, _get_role(current_user))


@router.get("")
@router.get("/")
def get_payments(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    status: Optional[str] = Query(None),
    method: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).get_all(current_user.id, _get_role(current_user), page, size, status, method, q)


@router.get("/order/{order_id}")
def get_payment_by_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).get_by_order(order_id, current_user.id, _get_role(current_user))


@router.post("/pay")
def pay_order(
    data: PayOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).pay_order(data, current_user.id, _get_role(current_user))


@router.post("/{order_id}/collect-cod")
def collect_cod(
    order_id: int,
    data: CollectCodRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).collect_cod(order_id, data, current_user.id, _get_role(current_user))


@router.post("/{order_id}/settle", dependencies=[Depends(require_admin)])
def settle_cod(
    order_id: int,
    data: SettleCodRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return PaymentService(db).settle_cod(order_id, data, current_user.id)
