from sqlalchemy.orm import Session
from database.models.notification import Notification
from services.notification_service.schemas import NotificationCreate


class NotificationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_user_id(self, user_id: int):
        return self.db.query(Notification).filter(Notification.user_id == user_id).all()

    def get_by_id(self, notification_id: int):
        return self.db.query(Notification).filter(Notification.id == notification_id).first()

    def create(self, data: NotificationCreate) -> Notification:
        notification = Notification(**data.model_dump())
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)
        return notification

    def mark_as_read(self, notification: Notification):
        notification.is_read = True
        self.db.commit()

