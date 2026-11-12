from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, Text
from sqlalchemy.sql import func
from database.base import Base
from shared.constants import ShipmentStatus


class Shipment(Base):
    __tablename__ = "shipments"

    id = Column(Integer, primary_key=True, index=True)
    shipment_code = Column(String(30), unique=True, nullable=False, index=True)
    order_id = Column(Integer, nullable=False)
    driver_id = Column(Integer)
    route_id = Column(Integer)
    status = Column(Enum(ShipmentStatus), default=ShipmentStatus.WAITING)
    picked_up_at = Column(DateTime(timezone=True))
    delivered_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class Tracking(Base):
    __tablename__ = "tracking"

    id = Column(Integer, primary_key=True, index=True)
    shipment_id = Column(Integer, nullable=False)
    location = Column(String(255), nullable=False)
    note = Column(Text)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

