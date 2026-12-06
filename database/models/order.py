from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, Text
from sqlalchemy.sql import func
from database.base import Base
from shared.constants import OrderStatus


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_code = Column(String(30), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, nullable=False)
    pickup_address = Column(String(255), nullable=False)
    delivery_address = Column(String(255), nullable=False)
    receiver_name = Column(String(100), nullable=False)
    receiver_phone = Column(String(20), nullable=False)
    status = Column(Enum(OrderStatus), default=OrderStatus.PENDING)
    shipping_type = Column(String(20), default="standard")
    total_weight = Column(Float, default=0)
    total_cost = Column(Float, default=0)
    cod_amount = Column(Float, default=0)
    shipping_payer = Column(String(20), default="sender")
    payment_method = Column(String(30), default="cod")
    payment_status = Column(String(30), default="unpaid")
    paid_at = Column(DateTime(timezone=True), nullable=True)
    note = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, nullable=False)
    item_name = Column(String(100), nullable=False)
    quantity = Column(Integer, default=1)
    weight = Column(Float, default=0)
    description = Column(Text)


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, nullable=False)
    status = Column(Enum(OrderStatus), nullable=False)
    changed_by = Column(Integer)
    note = Column(Text)
    changed_at = Column(DateTime(timezone=True), server_default=func.now())

