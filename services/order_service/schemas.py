from pydantic import BaseModel
from typing import Optional, List
from shared.constants import OrderStatus


class OrderItemCreate(BaseModel):
    item_name: str
    quantity: int = 1
    weight: float = 0.0
    description: Optional[str] = None


class OrderItemResponse(BaseModel):
    id: int
    order_id: int
    item_name: str
    quantity: int
    weight: float
    description: Optional[str] = None

    class Config:
        from_attributes = True


class OrderCreate(BaseModel):
    customer_id: int
    pickup_address: str
    delivery_address: str
    receiver_name: str
    receiver_phone: str
    shipping_type: Optional[str] = "standard"
    shipping_payer: Optional[str] = "sender"     # sender | receiver
    payment_method: Optional[str] = "cod"        # cod | bank_qr | e_wallet
    cod_amount: Optional[float] = 0.0
    total_cost: Optional[float] = 0.0
    note: Optional[str] = None
    items: List[OrderItemCreate] = []


class OrderUpdate(BaseModel):
    pickup_address: Optional[str] = None
    delivery_address: Optional[str] = None
    receiver_name: Optional[str] = None
    receiver_phone: Optional[str] = None
    status: Optional[OrderStatus] = None
    note: Optional[str] = None


class OrderStatusHistoryResponse(BaseModel):
    id: int
    order_id: int
    status: OrderStatus
    changed_by: Optional[int] = None
    note: Optional[str] = None
    changed_at: Optional[object] = None

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: int
    order_code: str
    customer_id: int
    pickup_address: str
    delivery_address: str
    receiver_name: str
    receiver_phone: str
    status: OrderStatus
    shipping_type: Optional[str] = "standard"
    total_weight: float
    total_cost: float
    cod_amount: Optional[float] = 0.0
    shipping_payer: Optional[str] = "sender"
    payment_method: Optional[str] = "cod"
    payment_status: Optional[str] = "unpaid"
    note: Optional[str] = None
    created_at: Optional[object] = None

    class Config:
        from_attributes = True


class OrderStatsResponse(BaseModel):
    total_orders: int
    pending: int
    confirmed: int
    picking_up: int
    shipping: int
    delivered: int
    cancelled: int

class OrderConfirmRequest(BaseModel):
    user_id: Optional[int] = None
    note: Optional[str] = None