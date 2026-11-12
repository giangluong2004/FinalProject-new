from contextlib import asynccontextmanager
from fastapi import FastAPI
from services.shipping_service.router import router
from database.connection import init_db, SessionLocal
from database.models.route import Warehouse, Route
from database.models.user import Driver, User
from shared.constants import UserRole


def seed_shipping_data():
    """Tự động khởi tạo dữ liệu kho bãi, tuyến đường và tài xế mẫu nếu chưa có"""
    db = SessionLocal()
    try:
        # 1. Kho bãi
        if db.query(Warehouse).count() == 0:
            wh1 = Warehouse(name="Kho Tổng Tân Bình - TP.HCM", address="123 Cộng Hòa, P.12, Q.Tân Bình, TP.HCM", phone="02838112233", capacity=5000)
            wh2 = Warehouse(name="Kho Trung Tâm Long Biên - Hà Nội", address="456 Nguyễn Văn Cừ, Long Biên, Hà Nội", phone="02438556677", capacity=5000)
            wh3 = Warehouse(name="Kho Trung Chuyển Hải Châu - Đà Nẵng", address="789 Nguyễn Hữu Thọ, Q.Hải Châu, Đà Nẵng", phone="02363998877", capacity=3000)
            db.add_all([wh1, wh2, wh3])
            db.commit()

            # 2. Tuyến đường
            r1 = Route(name="Tuyến Bắc - Nam (Hà Nội → TP.HCM)", from_warehouse_id=wh2.id, to_warehouse_id=wh1.id, distance=1720.0, estimated_hours=48.0)
            r2 = Route(name="Tuyến Miền Trung (Đà Nẵng → TP.HCM)", from_warehouse_id=wh3.id, to_warehouse_id=wh1.id, distance=960.0, estimated_hours=24.0)
            r3 = Route(name="Tuyến Miền Bắc (Hà Nội → Đà Nẵng)", from_warehouse_id=wh2.id, to_warehouse_id=wh3.id, distance=760.0, estimated_hours=18.0)
            r4 = Route(name="Tuyến Nội thành TP.HCM (Giao nhanh)", from_warehouse_id=wh1.id, to_warehouse_id=wh1.id, distance=35.0, estimated_hours=4.0)
            r5 = Route(name="Tuyến Nội thành Hà Nội (Giao nhanh)", from_warehouse_id=wh2.id, to_warehouse_id=wh2.id, distance=30.0, estimated_hours=4.0)
            db.add_all([r1, r2, r3, r4, r5])
            db.commit()

        # 3. Tài xế mẫu (nếu chưa có)
        if db.query(Driver).count() == 0:
            # Tạo user driver
            d_user = User(
                username="driver_express",
                email="driver_express@example.com",
                password_hash="$2b$12$e8YkZom751vYk7uM0i7jheO4hYcKzYq2vXv4UqH9mJ.Q.Ld7eTqla",
                role=UserRole.DRIVER,
                is_active=True
            )
            db.add(d_user)
            db.commit()
            db.refresh(d_user)

            d1 = Driver(
                user_id=d_user.id,
                full_name="Nguyễn Văn Tài (Tài xế 1)",
                phone="0912345678",
                license_plate="29C-888.99",
                vehicle_type="Xe tải 2.5 tấn",
                is_available=True
            )
            d2 = Driver(
                user_id=d_user.id,
                full_name="Trần Văn Giao (Tài xế 2)",
                phone="0987654321",
                license_plate="59P-123.45",
                vehicle_type="Xe máy chở hàng",
                is_available=True
            )
            db.add_all([d1, d2])
            db.commit()

        print("✅ Dữ liệu mẫu Shipping Service đã sẵn sàng.")
    except Exception as e:
        print(f"⚠️ Lưu ý khi seed shipping data: {e}")
        db.rollback()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_shipping_data()
    yield


app = FastAPI(title="Shipping Service", version="1.0.0", lifespan=lifespan)
app.include_router(router, prefix="/api/v1/shipping", tags=["Shipping"])


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "shipping_service"}
