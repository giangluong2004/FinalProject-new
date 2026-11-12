from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from sqlalchemy.sql import func
from database.base import Base


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    from_warehouse_id = Column(Integer)
    to_warehouse_id = Column(Integer)
    distance = Column(Float)
    estimated_hours = Column(Float)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Warehouse(Base):
    __tablename__ = "warehouses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    address = Column(String(255), nullable=False)
    phone = Column(String(20))
    capacity = Column(Integer)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

