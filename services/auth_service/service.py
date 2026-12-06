from sqlalchemy.orm import Session
from database.models.user import User
from services.auth_service.schemas import RegisterRequest, LoginRequest, ProfileUpdateRequest, ChangePasswordRequest
from services.auth_service.repository import AuthRepository
from services.auth_service.dependencies import hash_password, verify_password, create_access_token
from shared.constants import UserRole
from shared.exceptions import UnauthorizedException, ConflictException, BadRequestException, ForbiddenException
from shared.response import success_response


class AuthService:
    def __init__(self, db: Session):
        self.repo = AuthRepository(db)

    def register(self, data: RegisterRequest):
        role_val = data.role.value if hasattr(data.role, "value") else str(data.role).lower()
        if role_val == UserRole.ADMIN.value:
            raise ForbiddenException(detail="Không được phép tự đăng ký tài khoản Quản trị viên qua cổng công khai")

        username = data.username.strip()
        email = data.email.strip().lower()

        if len(username) < 3:
            raise BadRequestException(detail="Tên đăng nhập phải có ít nhất 3 ký tự")

        if len(data.password) < 6:
            raise BadRequestException(detail="Mật khẩu phải có ít nhất 6 ký tự")

        if self.repo.get_by_username(username):
            raise ConflictException(detail="Tên đăng nhập đã tồn tại")

        if self.repo.get_by_email(email):
            raise ConflictException(detail="Email này đã được sử dụng")

        data.username = username
        data.email = email

        hashed = hash_password(data.password)
        user = self.repo.create_user(data, hashed)
        profile = self.repo.get_user_profile(user)
        return success_response(profile, "Đăng ký tài khoản thành công")

    def login(self, data: LoginRequest):
        identifier = data.username.strip()
        user = self.repo.get_by_username_or_email(identifier)

        if not user or not verify_password(data.password, user.password_hash):
            raise UnauthorizedException(detail="Tài khoản hoặc mật khẩu không chính xác")

        if not user.is_active:
            raise UnauthorizedException(detail="Tài khoản đã bị tạm khóa. Vui lòng liên hệ quản trị viên")

        role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
        token = create_access_token({
            "sub": str(user.id),
            "username": user.username,
            "role": role_str,
            "email": user.email
        })

        profile = self.repo.get_user_profile(user)
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": profile
        }

    def get_me(self, current_user: User):
        profile = self.repo.get_user_profile(current_user)
        return success_response(profile, "Lấy thông tin tài khoản thành công")

    def update_profile(self, current_user: User, data: ProfileUpdateRequest):
        try:
            updated_profile = self.repo.update_user_profile(current_user, data)
            return success_response(updated_profile, "Cập nhật hồ sơ tài khoản thành công")
        except ValueError as e:
            raise ConflictException(detail=str(e))
        except Exception as e:
            raise BadRequestException(detail=f"Lỗi cập nhật hồ sơ: {str(e)}")

    def change_password(self, current_user: User, data: ChangePasswordRequest):
        if not verify_password(data.current_password, current_user.password_hash):
            raise UnauthorizedException(detail="Mật khẩu hiện tại không chính xác")

        if len(data.new_password) < 6:
            raise BadRequestException(detail="Mật khẩu mới phải có ít nhất 6 ký tự")

        new_hash = hash_password(data.new_password)
        self.repo.update_password(current_user, new_hash)
        return success_response(None, "Đổi mật khẩu thành công. Vui lòng sử dụng mật khẩu mới cho các lần đăng nhập tiếp theo")
