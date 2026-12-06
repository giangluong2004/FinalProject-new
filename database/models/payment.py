from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from sqlalchemy.sql import func
from database.base import Base


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    transaction_code = Column(String(40), unique=True, nullable=False, index=True)
    settlement_code = Column(String(40), nullable=True, index=True)
    order_id = Column(Integer, unique=True, nullable=False, index=True)
    order_code = Column(String(30), nullable=False, index=True)
    customer_id = Column(Integer, nullable=False, index=True)

    payment_method = Column(String(30), default="cod")       # cod | bank_qr | e_wallet
    shipping_payer = Column(String(20), default="sender")    # sender | receiver
    shipping_fee = Column(Float, default=0)
    cod_amount = Column(Float, default=0)

    amount_paid = Column(Float, default=0)                   # Số tiền cước đã trả qua QR/Ví
    driver_collect_amount = Column(Float, default=0)         # Tổng tiền tài xế phải thu người nhận
    collected_amount = Column(Float, default=0)              # Thực thu của người nhận

    status = Column(String(30), default="unpaid", index=True)  # unpaid | paid | cod_collected | settled | refunded

    bank_name = Column(String(80), default="MB Bank (MBB)")
    bank_account = Column(String(40), default="0368889999")
    bank_account_name = Column(String(120), default="CONG TY LOGISTICS EXPRESS")
    transfer_content = Column(String(120), nullable=True)

    paid_by = Column(Integer, nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    collected_by = Column(Integer, nullable=True)
    collected_at = Column(DateTime(timezone=True), nullable=True)
    settled_by = Column(Integer, nullable=True)
    settled_at = Column(DateTime(timezone=True), nullable=True)

    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
