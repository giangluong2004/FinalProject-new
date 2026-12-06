from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
import os
import time

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "mysql+pymysql://admin:123456@localhost:3306/shipping_db")

engine = create_engine(DATABASE_URL, echo=False, pool_pre_ping=True, pool_recycle=1800)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """Dependency: lấy database session cho mỗi request"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_order_payment_columns():
    """Đảm bảo bảng orders có đầy đủ các cột thanh toán/COD khi nâng cấp schema hiện có."""
    columns_to_add = [
        ("shipping_type", "VARCHAR(20) DEFAULT 'standard'"),
        ("cod_amount", "DOUBLE DEFAULT 0"),
        ("shipping_payer", "VARCHAR(20) DEFAULT 'sender'"),
        ("payment_method", "VARCHAR(30) DEFAULT 'cod'"),
        ("payment_status", "VARCHAR(30) DEFAULT 'unpaid'"),
        ("paid_at", "DATETIME NULL"),
    ]
    with engine.begin() as conn:
        for col_name, col_def in columns_to_add:
            exists = conn.execute(
                text(
                    "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
                    "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = :col"
                ),
                {"col": col_name},
            ).scalar()
            if not exists:
                conn.execute(text(f"ALTER TABLE orders ADD COLUMN {col_name} {col_def}"))


def init_db(retries: int = 30, delay: int = 2):
    """Tự động kiểm tra và tạo toàn bộ bảng trong MySQL nếu chưa có (kèm cơ chế đợi DB khởi động)"""
    from database.base import Base
    import database.models  # noqa: Đăng ký toàn bộ Model vào Base.metadata

    for attempt in range(retries):
        try:
            Base.metadata.create_all(bind=engine)
            _ensure_order_payment_columns()
            print("✅ Database tables initialized successfully.")
            return True
        except Exception as e:
            if attempt < retries - 1:
                print(f"⏳ Waiting for MySQL to be ready (attempt {attempt + 1}/{retries})...")
                time.sleep(delay)
            else:
                print(f"❌ Could not initialize database: {e}")
                raise e
