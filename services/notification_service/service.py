from sqlalchemy.orm import Session
from services.notification_service.repository import NotificationRepository
from services.notification_service.schemas import NotificationCreate
from shared.response import success_response
from shared.exceptions import NotFoundException


class NotificationService:
    def __init__(self, db: Session):
        self.repo = NotificationRepository(db)

    def get_by_user(self, user_id: int):
        notifications = self.repo.get_by_user_id(user_id)
        return success_response(notifications)

    def create(self, data: NotificationCreate):
        notification = self.repo.create(data)
        return success_response({"id": notification.id}, "Tạo thông báo thành công")

    def mark_as_read(self, notification_id: int):
        notification = self.repo.get_by_id(notification_id)
        if not notification:
            raise NotFoundException(detail="Không tìm thấy thông báo")
        self.repo.mark_as_read(notification)
        return success_response(message="Đã đánh dấu đã đọc")

