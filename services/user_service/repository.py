import time
from typing import Optional, List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc
from passlib.context import CryptContext

from database.models.user import User, Customer, Driver
from database.models.order import Order
from database.models.shipment import Shipment
from shared.constants import UserRole
from shared.utils import paginate
from services.user_service.schemas import (
    CustomerCreate,
    CustomerUpdate,
    DriverCreate,
    DriverUpdate,
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def _enrich_customer(self, customer: Customer) -> Dict[str, Any]:
        user = self.db.query(User).filter(User.id == customer.user_id).first()
        order_count = self.db.query(Order).filter(Order.customer_id == customer.user_id).count()

        return {
            "id": customer.id,
            "user_id": customer.user_id,
            "full_name": customer.full_name,
            "phone": customer.phone,
            "address": customer.address,
            "username": user.username if user else None,
            "email": user.email if user else None,
            "is_active": user.is_active if user else True,
            "created_at": customer.created_at,
            "order_count": order_count,
        }

    def _enrich_driver(self, driver: Driver) -> Dict[str, Any]:
        user = self.db.query(User).filter(User.id == driver.user_id).first()
        shipment_count = self.db.query(Shipment).filter(Shipment.driver_id == driver.id).count()

        return {
            "id": driver.id,
            "user_id": driver.user_id,
            "full_name": driver.full_name,
            "phone": driver.phone,
            "license_plate": driver.license_plate,
            "vehicle_type": driver.vehicle_type,
            "is_available": driver.is_available,
            "username": user.username if user else None,
            "email": user.email if user else None,
            "is_active": user.is_active if user else True,
            "created_at": driver.created_at,
            "shipment_count": shipment_count,
        }

    # ── CUSTOMER REPOSITORY ──

    def get_customers(
        self,
        page: int = 1,
        size: int = 10,
        q: Optional[str] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        query = self.db.query(Customer)

        if q and q.strip():
            kw = f"%{q.strip()}%"
            matching_user_ids = self.db.query(User.id).filter(
                or_(
                    User.username.like(kw),
                    User.email.like(kw),
                )
            ).subquery()

            query = query.filter(
                or_(
                    Customer.full_name.like(kw),
                    Customer.phone.like(kw),
                    Customer.address.like(kw),
                    Customer.user_id.in_(matching_user_ids),
                )
            )

        total = query.count()
        customers = paginate(query.order_by(desc(Customer.created_at)), page, size).all()
        enriched = [self._enrich_customer(c) for c in customers]
        return enriched, total

    def get_customer_by_id(self, customer_id: int) -> Optional[Dict[str, Any]]:
        c = self.db.query(Customer).filter(Customer.id == customer_id).first()
        if not c:
            return None
        return self._enrich_customer(c)

    def search_customers_by_phone(self, phone: str) -> List[Dict[str, Any]]:
        clean_phone = (phone or "").strip()
        if not clean_phone:
            return []
        customers = (
            self.db.query(Customer)
            .filter(Customer.phone.ilike(f"%{clean_phone}%"))
            .order_by(desc(Customer.created_at), Customer.id.desc())
            .all()
        )
        return [self._enrich_customer(c) for c in customers]

    def create_customer(self, data: CustomerCreate) -> Customer:
        user_id = data.user_id

        # Nếu chưa có user_id, tạo tài khoản User mới
        if not user_id:
            ts = int(time.time())
            uname = data.username.strip() if (data.username and data.username.strip()) else f"cus_{ts}"
            uemail = data.email.strip().lower() if (data.email and data.email.strip()) else f"{uname}@logistics.vn"

            hashed_pass = pwd_context.hash(data.password or "123456")
            user = User(
                username=uname,
                email=uemail,
                password_hash=hashed_pass,
                role=UserRole.CUSTOMER,
                is_active=True
            )
            self.db.add(user)
            self.db.flush()
            user_id = user.id

        customer = Customer(
            user_id=user_id,
            full_name=data.full_name.strip(),
            phone=data.phone.strip(),
            address=data.address.strip() if data.address else ""
        )
        self.db.add(customer)
        self.db.commit()
        self.db.refresh(customer)
        return customer

    def update_customer(self, customer_id: int, data: CustomerUpdate) -> Optional[Dict[str, Any]]:
        customer = self.db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            return None

        if data.full_name is not None:
            customer.full_name = data.full_name.strip()
        if data.phone is not None:
            customer.phone = data.phone.strip()
        if data.address is not None:
            customer.address = data.address.strip()

        self.db.commit()
        self.db.refresh(customer)
        return self._enrich_customer(customer)

    def delete_customer(self, customer_id: int) -> bool:
        customer = self.db.query(Customer).filter(Customer.id == customer_id).first()
        if not customer:
            return False
        self.db.delete(customer)
        self.db.commit()
        return True

    # ── DRIVER REPOSITORY ──

    def get_drivers(
        self,
        page: int = 1,
        size: int = 10,
        q: Optional[str] = None,
        is_available: Optional[bool] = None,
        vehicle_type: Optional[str] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        query = self.db.query(Driver)

        if is_available is not None:
            query = query.filter(Driver.is_available == is_available)

        if vehicle_type and vehicle_type.strip():
            query = query.filter(Driver.vehicle_type == vehicle_type.strip())

        if q and q.strip():
            kw = f"%{q.strip()}%"
            matching_user_ids = self.db.query(User.id).filter(
                or_(
                    User.username.like(kw),
                    User.email.like(kw),
                )
            ).subquery()

            query = query.filter(
                or_(
                    Driver.full_name.like(kw),
                    Driver.phone.like(kw),
                    Driver.license_plate.like(kw),
                    Driver.vehicle_type.like(kw),
                    Driver.user_id.in_(matching_user_ids),
                )
            )

        total = query.count()
        drivers = paginate(query.order_by(desc(Driver.created_at)), page, size).all()
        enriched = [self._enrich_driver(d) for d in drivers]
        return enriched, total

    def get_driver_by_id(self, driver_id: int) -> Optional[Dict[str, Any]]:
        d = self.db.query(Driver).filter(Driver.id == driver_id).first()
        if not d:
            return None
        return self._enrich_driver(d)

    def create_driver(self, data: DriverCreate) -> Driver:
        user_id = data.user_id

        # Nếu chưa có user_id, tạo tài khoản User mới
        if not user_id:
            ts = int(time.time())
            uname = data.username.strip() if (data.username and data.username.strip()) else f"driver_{ts}"
            uemail = data.email.strip().lower() if (data.email and data.email.strip()) else f"{uname}@logistics.vn"

            hashed_pass = pwd_context.hash(data.password or "123456")
            user = User(
                username=uname,
                email=uemail,
                password_hash=hashed_pass,
                role=UserRole.DRIVER,
                is_active=True
            )
            self.db.add(user)
            self.db.flush()
            user_id = user.id

        driver = Driver(
            user_id=user_id,
            full_name=data.full_name.strip(),
            phone=data.phone.strip(),
            license_plate=data.license_plate.strip() if data.license_plate else "",
            vehicle_type=data.vehicle_type.strip() if data.vehicle_type else "Xe máy",
            is_available=data.is_available if data.is_available is not None else True
        )
        self.db.add(driver)
        self.db.commit()
        self.db.refresh(driver)
        return driver

    def update_driver(self, driver_id: int, data: DriverUpdate) -> Optional[Dict[str, Any]]:
        driver = self.db.query(Driver).filter(Driver.id == driver_id).first()
        if not driver:
            return None

        if data.full_name is not None:
            driver.full_name = data.full_name.strip()
        if data.phone is not None:
            driver.phone = data.phone.strip()
        if data.license_plate is not None:
            driver.license_plate = data.license_plate.strip()
        if data.vehicle_type is not None:
            driver.vehicle_type = data.vehicle_type.strip()
        if data.is_available is not None:
            driver.is_available = data.is_available

        self.db.commit()
        self.db.refresh(driver)
        return self._enrich_driver(driver)

    def update_driver_availability(self, driver_id: int, is_available: bool) -> Optional[Dict[str, Any]]:
        driver = self.db.query(Driver).filter(Driver.id == driver_id).first()
        if not driver:
            return None
        driver.is_available = is_available
        self.db.commit()
        self.db.refresh(driver)
        return self._enrich_driver(driver)

    def delete_driver(self, driver_id: int) -> bool:
        driver = self.db.query(Driver).filter(Driver.id == driver_id).first()
        if not driver:
            return False
        self.db.delete(driver)
        self.db.commit()
        return True

    # ── STATS REPOSITORY ──

    def get_user_stats(self) -> Dict[str, int]:
        total_users = self.db.query(User).count()
        total_customers = self.db.query(Customer).count()
        total_drivers = self.db.query(Driver).count()
        available_drivers = self.db.query(Driver).filter(Driver.is_available == True).count()
        busy_drivers = total_drivers - available_drivers

        return {
            "total_users": total_users,
            "total_customers": total_customers,
            "total_drivers": total_drivers,
            "available_drivers": available_drivers,
            "busy_drivers": busy_drivers,
        }