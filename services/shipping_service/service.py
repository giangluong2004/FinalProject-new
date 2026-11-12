from typing import Optional
from sqlalchemy.orm import Session
from services.shipping_service.repository import ShippingRepository
from services.shipping_service.schemas import (
    ShipmentCreate,
    ShipmentAssignUpdate,
    ShipmentStatusUpdate,
    TrackingCreate,
    RouteCreate,
    WarehouseCreate,
)
from shared.response import success_response, pagination_response
from shared.exceptions import NotFoundException, BadRequestException
from shared.utils import generate_shipment_code


class ShippingService:
    def __init__(self, db: Session):
        self.repo = ShippingRepository(db)

    def get_all_shipments(
        self,
        page: int = 1,
        size: int = 10,
        status: Optional[str] = None,
        q: Optional[str] = None,
        driver_id: Optional[int] = None
    ):
        shipments, total = self.repo.get_all_shipments(page, size, status, q, driver_id)
        return pagination_response(shipments, total, page, size)

    def get_shipping_stats(self):
        stats = self.repo.get_shipping_stats()
        return success_response(stats, "Thống kê chuyến hàng thành công")

    def get_unassigned_orders(self):
        orders = self.repo.get_unassigned_orders()
        return success_response(orders, "Lấy danh sách đơn hàng chờ phân công thành công")

    def get_shipment_by_id(self, shipment_id: int):
        detail = self.repo.get_shipment_detail_by_id(shipment_id)
        if not detail:
            raise NotFoundException(detail="Không tìm thấy chuyến hàng yêu cầu")
        return success_response(detail)

    def create_shipment(self, data: ShipmentCreate):
        if not data.order_id:
            raise BadRequestException(detail="Mã đơn hàng (order_id) không được để trống")

        # Kiểm tra xem đơn hàng đã có shipment chưa
        existing = self.repo.db.query(self.repo.db.query(self.repo.get_shipment_by_id).first.__self__.models.shipment.Shipment if hasattr(self.repo, 'models') else None)
        # Sử dụng truy vấn trực tiếp an toàn
        from database.models.shipment import Shipment
        existed_shipment = self.repo.db.query(Shipment).filter(Shipment.order_id == data.order_id).first()
        if existed_shipment:
            raise BadRequestException(detail=f"Đơn hàng #{data.order_id} đã có chuyến hàng ({existed_shipment.shipment_code})")

        code = generate_shipment_code()
        shipment = self.repo.create_shipment(data, code)
        return success_response(
            {"id": shipment.id, "shipment_code": shipment.shipment_code},
            "Khởi tạo chuyến hàng thành công"
        )

    def assign_shipment(self, shipment_id: int, data: ShipmentAssignUpdate):
        shipment = self.repo.get_shipment_by_id(shipment_id)
        if not shipment:
            raise NotFoundException(detail="Không tìm thấy chuyến hàng")

        updated = self.repo.assign_driver_and_route(
            shipment=shipment,
            driver_id=data.driver_id,
            route_id=data.route_id,
            note=data.note
        )
        return success_response(
            {"id": updated.id, "driver_id": updated.driver_id, "route_id": updated.route_id},
            "Phân công tài xế & tuyến đường thành công"
        )

    def update_status(self, shipment_id: int, data: ShipmentStatusUpdate):
        shipment = self.repo.get_shipment_by_id(shipment_id)
        if not shipment:
            raise NotFoundException(detail="Không tìm thấy chuyến hàng")

        updated = self.repo.update_shipment_status(
            shipment=shipment,
            new_status=data.status,
            location=data.location,
            note=data.note
        )
        st_val = updated.status.value if hasattr(updated.status, "value") else str(updated.status)
        return success_response(
            {"id": updated.id, "status": st_val},
            "Cập nhật trạng thái chuyến hàng thành công"
        )

    def track_order_or_shipment(self, code: str):
        if not code or not code.strip():
            raise BadRequestException(detail="Vui lòng cung cấp mã vận đơn hoặc mã chuyến hàng")

        tracking_data = self.repo.get_tracking_full_detail(code)
        if not tracking_data:
            raise NotFoundException(detail=f"Không tìm thấy dữ liệu vận chuyển cho mã '{code}'")

        return success_response(tracking_data, "Tra cứu lộ trình thành công")

    def add_tracking(self, data: TrackingCreate):
        shipment = self.repo.get_shipment_by_id(data.shipment_id)
        if not shipment:
            raise NotFoundException(detail="Không tìm thấy chuyến hàng tương ứng")

        tracking = self.repo.add_tracking(data)
        return success_response(
            {"id": tracking.id, "shipment_id": tracking.shipment_id},
            "Bổ sung mốc hành trình thành công"
        )

    # ── Routes & Warehouses ──
    def get_routes(self):
        routes = self.repo.get_routes()
        return success_response([
            {
                "id": r.id,
                "name": r.name,
                "from_warehouse_id": r.from_warehouse_id,
                "to_warehouse_id": r.to_warehouse_id,
                "distance": r.distance,
                "estimated_hours": r.estimated_hours,
            } for r in routes
        ])

    def create_route(self, data: RouteCreate):
        route = self.repo.create_route(data)
        return success_response({"id": route.id, "name": route.name}, "Tạo tuyến đường thành công")

    def get_warehouses(self):
        whs = self.repo.get_warehouses()
        return success_response([
            {
                "id": w.id,
                "name": w.name,
                "address": w.address,
                "phone": w.phone,
                "capacity": w.capacity,
            } for w in whs
        ])

    def create_warehouse(self, data: WarehouseCreate):
        wh = self.repo.create_warehouse(data)
        return success_response({"id": wh.id, "name": wh.name}, "Tạo kho bãi thành công")

    def get_available_drivers(self):
        drivers = self.repo.get_drivers()
        return success_response([
            {
                "id": d.id,
                "full_name": d.full_name,
                "phone": d.phone,
                "license_plate": d.license_plate,
                "vehicle_type": d.vehicle_type,
                "is_available": d.is_available,
            } for d in drivers
        ])
