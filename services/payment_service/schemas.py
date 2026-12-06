from pydantic import BaseModel
from typing import Optional


class PayOrderRequest(BaseModel):
    order_id: int
    payment_method: str = "bank_qr"  # bank_qr | e_wallet
    note: Optional[str] = None


class CollectCodRequest(BaseModel):
    collected_amount: Optional[float] = None
    note: Optional[str] = None


class SettleCodRequest(BaseModel):
    note: Optional[str] = None
