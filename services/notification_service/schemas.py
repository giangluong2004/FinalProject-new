from pydantic import BaseModel
from typing import Optional
from shared.constants import NotificationType


class NotificationCreate(BaseModel):
    user_id: int
    type: NotificationType = NotificationType.SYSTEM
    title: str
    message: str


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    type: NotificationType
    title: str
    message: str
    is_read: bool

    class Config:
        from_attributes = True

