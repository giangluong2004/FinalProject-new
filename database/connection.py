from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
import os
import time

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "mysql+pymysql://admin:123456@localhost:3306/shipping_db")

engine = create_engine(DATABASE_URL, echo=False)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """Dependency: lấy database session cho mỗi request"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(retries: int = 15, delay: int = 2):
    """Tự động kiểm tra và tạo toàn bộ bảng trong MySQL nếu chưa có (kèm cơ chế đợi DB khởi động)"""
    from database.base import Base
    import database.models  # noqa: Đăng ký toàn bộ Model vào Base.metadata

    for attempt in range(retries):
        try:
            Base.metadata.create_all(bind=engine)
            print("✅ Database tables initialized successfully.")
            return True
        except Exception as e:
            if attempt < retries - 1:
                print(f"⏳ Waiting for MySQL to be ready (attempt {attempt + 1}/{retries})...")
                time.sleep(delay)
            else:
                print(f"❌ Could not initialize database: {e}")
                raise e
