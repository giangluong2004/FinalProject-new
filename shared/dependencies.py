import os
from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from database.connection import get_db
from database.models.user import User
from shared.constants import UserRole
from shared.exceptions import UnauthorizedException, ForbiddenException

SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    """Lấy thông tin người dùng từ JWT Token gửi lên trong Header"""
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise UnauthorizedException(detail="Token không hợp lệ")
    except JWTError:
        raise UnauthorizedException(detail="Token không hợp lệ hoặc đã hết hạn")

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        raise UnauthorizedException(detail="Tài khoản không tồn tại")
    if not user.is_active:
        raise UnauthorizedException(detail="Tài khoản đã bị tạm khóa")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Chặn quyền: Chỉ cho phép tài khoản có Role là ADMIN đi tiếp"""
    role_val = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
    if role_val != UserRole.ADMIN.value:
        raise ForbiddenException(detail="Chức năng này chỉ dành cho Quản trị viên (Admin)!")
    return current_user