# 🚚 Hệ Thống Quản Lý Vận Đơn & Vận Chuyển Hàng Hóa (Microservices)

## Công Nghệ
- **Backend:** FastAPI + SQLAlchemy ORM (Microservices)
- **Frontend:** FastAPI + HTML / CSS / JavaScript thuần
- **Database:** MySQL 8.0 (Docker)
- **Containerization:** Docker & Docker Compose

## Kiến Trúc Hệ Thống (Containers)
| Container / Service | Port | Chức Năng |
|---|---|---|
| `db` | 3306 | MySQL 8.0 Database dùng chung |
| `auth_service` | 8001 | Xác thực JWT & tài khoản |
| `user_service` | 8002 | Quản lý khách hàng, tài xế, admin |
| `order_service` | 8003 | Quản lý vận đơn & hàng hóa |
| `shipping_service` | 8004 | Quản lý lộ trình & theo dõi (tracking) |
| `notification_service` | 8005 | Quản lý thông báo |
| `gateway` | 8000 | API Gateway (Reverse Proxy điều hướng) |
| `frontend_service` | 8080 | Phục vụ giao diện người dùng |

---

## Cách Khởi Chạy Toàn Bộ Hệ Thống Với Docker

Chỉ cần 1 câu lệnh duy nhất:
```bash
docker-compose up --build
```

Sau khi chạy xong:
- **Giao diện Frontend:** [http://localhost:8080](http://localhost:8080)
- **API Gateway (Swagger UI):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Docs từng service:**
  - Auth: [http://localhost:8001/docs](http://localhost:8001/docs)
  - Users: [http://localhost:8002/docs](http://localhost:8002/docs)
  - Orders: [http://localhost:8003/docs](http://localhost:8003/docs)
  - Shipping: [http://localhost:8004/docs](http://localhost:8004/docs)
  - Notifications: [http://localhost:8005/docs](http://localhost:8005/docs)



  docker exec -it shipping_mysql mysql -u admin -p123456 shipping_db
