from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from services.notification_service.service import NotificationService
from services.notification_service.schemas import NotificationCreate

router = APIRouter()


@router.get("/{user_id}")
def get_notifications(user_id: int, db: Session = Depends(get_db)):
    service = NotificationService(db)
    return service.get_by_user(user_id)


@router.post("/")
def create_notification(data: NotificationCreate, db: Session = Depends(get_db)):
    service = NotificationService(db)
    return service.create(data)


@router.put("/{notification_id}/read")
def mark_as_read(notification_id: int, db: Session = Depends(get_db)):
    service = NotificationService(db)
    return service.mark_as_read(notification_id)

