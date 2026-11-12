from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import or_
from database.models.user import User, Customer, Driver, Admin
from shared.constants import UserRole
from services.auth_service.schemas import RegisterRequest, ProfileUpdateRequest


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_username(self, username: str) -> Optional[User]:
        return self.db.query(User).filter(User.username == username).first()

    def get_by_email(self, email: str) -> Optional[User]:
        return self.db.query(User).filter(User.email == email).first()

    def get_by_username_or_email(self, identifier: str) -> Optional[User]:
        return self.db.query(User).filter(
            or_(User.username == identifier, User.email == identifier)
        ).first()

    def create_user(self, data: RegisterRequest, password_hash: str) -> User:
        user = User(
            username=data.username,
            email=data.email,
            password_hash=password_hash,
            role=data.role
        )
        self.db.add(user)
        self.db.flush()

        role_val = data.role.value if hasattr(data.role, "value") else str(data.role)

        if role_val == UserRole.CUSTOMER.value:
            customer = Customer(
                user_id=user.id,
                full_name=data.full_name or data.username,
                phone=data.phone or "",
                address=data.address or ""
            )
            self.db.add(customer)
        elif role_val == UserRole.DRIVER.value:
            driver = Driver(
                user_id=user.id,
                full_name=data.full_name or data.username,
                phone=data.phone or ""
            )
            self.db.add(driver)
        elif role_val == UserRole.ADMIN.value:
            admin = Admin(
                user_id=user.id,
                full_name=data.full_name or data.username
            )
            self.db.add(admin)

        self.db.commit()
        self.db.refresh(user)
        return user

    def update_user_profile(self, user: User, data: ProfileUpdateRequest) -> dict:
        if data.email and data.email.strip().lower() != user.email:
            new_email = data.email.strip().lower()
            existing = self.get_by_email(new_email)
            if existing and existing.id != user.id:
                raise ValueError("Email này đã được sử dụng bởi tài khoản khác")
            user.email = new_email

        role_val = user.role.value if hasattr(user.role, "value") else str(user.role)

        if role_val == UserRole.CUSTOMER.value:
            customer = self.db.query(Customer).filter(Customer.user_id == user.id).first()
            if not customer:
                customer = Customer(user_id=user.id, full_name=user.username, phone="")
                self.db.add(customer)
            if data.full_name is not None: customer.full_name = data.full_name.strip()
            if data.phone is not None: customer.phone = data.phone.strip()
            if data.address is not None: customer.address = data.address.strip()

        elif role_val == UserRole.DRIVER.value:
            driver = self.db.query(Driver).filter(Driver.user_id == user.id).first()
            if not driver:
                driver = Driver(user_id=user.id, full_name=user.username, phone="")
                self.db.add(driver)
            if data.full_name is not None: driver.full_name = data.full_name.strip()
            if data.phone is not None: driver.phone = data.phone.strip()
            if data.license_plate is not None: driver.license_plate = data.license_plate.strip()
            if data.vehicle_type is not None: driver.vehicle_type = data.vehicle_type.strip()

        elif role_val == UserRole.ADMIN.value:
            admin = self.db.query(Admin).filter(Admin.user_id == user.id).first()
            if not admin:
                admin = Admin(user_id=user.id, full_name=user.username)
                self.db.add(admin)
            if data.full_name is not None: admin.full_name = data.full_name.strip()

        self.db.commit()
        self.db.refresh(user)
        return self.get_user_profile(user)

    def update_password(self, user: User, password_hash: str):
        user.password_hash = password_hash
        self.db.commit()
        self.db.refresh(user)

    def get_user_profile(self, user: User) -> dict:
        full_name = user.username
        phone = None
        address = None
        license_plate = None
        vehicle_type = None

        role_val = user.role.value if hasattr(user.role, "value") else str(user.role)

        if role_val == UserRole.CUSTOMER.value:
            customer = self.db.query(Customer).filter(Customer.user_id == user.id).first()
            if customer:
                full_name = customer.full_name
                phone = customer.phone
                address = customer.address
        elif role_val == UserRole.DRIVER.value:
            driver = self.db.query(Driver).filter(Driver.user_id == user.id).first()
            if driver:
                full_name = driver.full_name
                phone = driver.phone
                license_plate = driver.license_plate
                vehicle_type = driver.vehicle_type
        elif role_val == UserRole.ADMIN.value:
            admin = self.db.query(Admin).filter(Admin.user_id == user.id).first()
            if admin:
                full_name = admin.full_name

        return {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": role_val,
            "full_name": full_name,
            "phone": phone,
            "address": address,
            "license_plate": license_plate,
            "vehicle_type": vehicle_type,
            "is_active": user.is_active,
        }
