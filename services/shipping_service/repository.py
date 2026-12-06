from datetime import datetime
from typing import Optional, List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc, func, select

from database.models.shipment import Shipment, Tracking
from database.models.order import Order, OrderStatusHistory
from database.models.user import Driver
from database.models.route import Route, Warehouse
from shared.constants import ShipmentStatus, OrderStatus
from shared.utils import paginate
from services.shipping_service.schemas import (
    ShipmentCreate,
    ShipmentAssignUpdate,
    ShipmentStatusUpdate,
    TrackingCreate,
    RouteCreate,
    WarehouseCreate,
)


class ShippingRepository:
    def __init__(self, db: Session):
        self.db = db

    def _enrich_shipment(self, shipment: Shipment) -> Dict[str, Any]:
        """Gắn kèm thông tin Order, Driver, Route vào Shipment"""
        order = self.db.query(Order).filter(Order.id == shipment.order_id).first()
        driver = self.db.query(Driver).filter(Driver.id == shipment.driver_id).first() if shipment.driver_id else None
        route = self.db.query(Route).filter(Route.id == shipment.route_id).first() if shipment.route_id else None

        st_val = shipment.status.value if hasattr(shipment.status, "value") else str(shipment.status)

        return {
            "id": shipment.id,
            "shipment_code": shipment.shipment_code,
            "order_id": shipment.order_id,
            "driver_id": shipment.driver_id,
            "route_id": shipment.route_id,
            "status": st_val,
            "picked_up_at": shipment.picked_up_at,
            "delivered_at": shipment.delivered_at,
            "created_at": shipment.created_at,
            "updated_at": shipment.updated_at,
            "order": {
                "id": order.id,
                "order_code": order.order_code,
                "customer_id": order.customer_id,
                "receiver_name": order.receiver_name,
                "receiver_phone": order.receiver_phone,
                "pickup_address": order.pickup_address,
                "delivery_address": order.delivery_address,
                "status": order.status.value if hasattr(order.status, "value") else str(order.status),
                "total_weight": order.total_weight,
                "total_cost": order.total_cost,
                "created_at": order.created_at,
            } if order else None,
            "driver": {
                "id": driver.id,
                "full_name": driver.full_name,
                "phone": driver.phone,
                "license_plate": driver.license_plate,
                "vehicle_type": driver.vehicle_type,
                "is_available": driver.is_available,
            } if driver else None,
            "route": {
                "id": route.id,
                "name": route.name,
                "from_warehouse_id": route.from_warehouse_id,
                "to_warehouse_id": route.to_warehouse_id,
                "distance": route.distance,
                "estimated_hours": route.estimated_hours,
            } if route else None,
        }

    def get_all_shipments(
        self,
        page: int = 1,
        size: int = 10,
        status: Optional[str] = None,
        q: Optional[str] = None,
        driver_id: Optional[int] = None
    ) -> Tuple[List[Dict[str, Any]], int]:
        query = self.db.query(Shipment)

        if status and status != "all":
            # Match status enum string
            query = query.filter(Shipment.status == status)

        if driver_id:
            query = query.filter(Shipment.driver_id == driver_id)

        if q and q.strip():
            kw = f"%{q.strip()}%"
            # Subqueries or joins for search
            matching_order_ids = select(Order.id).where(
                or_(
                    Order.order_code.like(kw),
                    Order.receiver_name.like(kw),
                    Order.receiver_phone.like(kw),
                    Order.delivery_address.like(kw),
                    Order.pickup_address.like(kw),
                )
            )

            matching_driver_ids = select(Driver.id).where(
                or_(
                    Driver.full_name.like(kw),
                    Driver.phone.like(kw),
                    Driver.license_plate.like(kw),
                )
            )

            query = query.filter(
                or_(
                    Shipment.shipment_code.like(kw),
                    Shipment.order_id.in_(matching_order_ids),
                    Shipment.driver_id.in_(matching_driver_ids),
                )
            )

        total = query.count()
        shipments = paginate(query.order_by(desc(Shipment.created_at)), page, size).all()
        enriched = [self._enrich_shipment(s) for s in shipments]
        return enriched, total

    def get_shipment_by_id(self, shipment_id: int) -> Optional[Shipment]:
        return self.db.query(Shipment).filter(Shipment.id == shipment_id).first()

    def get_shipment_detail_by_id(self, shipment_id: int) -> Optional[Dict[str, Any]]:
        shipment = self.get_shipment_by_id(shipment_id)
        if not shipment:
            return None
        enriched = self._enrich_shipment(shipment)
        tracking_logs = self.db.query(Tracking).filter(
            Tracking.shipment_id == shipment_id
        ).order_by(desc(Tracking.timestamp)).all()

        enriched["tracking_history"] = [
            {
                "id": t.id,
                "shipment_id": t.shipment_id,
                "location": t.location,
                "note": t.note,
                "timestamp": t.timestamp
            } for t in tracking_logs
        ]
        return enriched

    def get_shipping_stats(self) -> Dict[str, int]:
        total = self.db.query(Shipment).count()
        waiting = self.db.query(Shipment).filter(Shipment.status == ShipmentStatus.WAITING).count()
        in_transit = self.db.query(Shipment).filter(Shipment.status == ShipmentStatus.IN_TRANSIT).count()
        at_warehouse = self.db.query(Shipment).filter(Shipment.status == ShipmentStatus.AT_WAREHOUSE).count()
        delivering = self.db.query(Shipment).filter(Shipment.status == ShipmentStatus.DELIVERING).count()
        completed = self.db.query(Shipment).filter(Shipment.status == ShipmentStatus.COMPLETED).count()

        return {
            "total": total,
            "waiting": waiting,
            "in_transit": in_transit,
            "at_warehouse": at_warehouse,
            "delivering": delivering,
            "completed": completed,
        }

    def get_unassigned_orders(self) -> List[Dict[str, Any]]:
        """Lấy danh sách các đơn hàng chưa được tạo chuyến vận chuyển (chưa có trong shipments)"""
        assigned_order_ids = select(Shipment.order_id)

        orders = self.db.query(Order).filter(
            Order.status.in_([OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PICKING_UP]),
            ~Order.id.in_(assigned_order_ids)
        ).order_by(desc(Order.created_at)).all()

        return [
            {
                "id": o.id,
                "order_code": o.order_code,
                "receiver_name": o.receiver_name,
                "receiver_phone": o.receiver_phone,
                "pickup_address": o.pickup_address,
                "delivery_address": o.delivery_address,
                "status": o.status.value if hasattr(o.status, "value") else str(o.status),
                "total_weight": o.total_weight,
                "total_cost": o.total_cost,
                "created_at": o.created_at,
            } for o in orders
        ]

    def create_shipment(self, data: ShipmentCreate, shipment_code: str) -> Shipment:
        shipment = Shipment(
            shipment_code=shipment_code,
            order_id=data.order_id,
            driver_id=data.driver_id,
            route_id=data.route_id,
            status=ShipmentStatus.WAITING
        )
        self.db.add(shipment)
        self.db.flush()

        # Cập nhật trạng thái tài xế nếu có gán
        if data.driver_id:
            driver = self.db.query(Driver).filter(Driver.id == data.driver_id).first()
            if driver:
                driver.is_available = False

        # Cập nhật trạng thái đơn hàng sang CONFIRMED hoặc PICKING_UP
        order = self.db.query(Order).filter(Order.id == data.order_id).first()
        if order and order.status == OrderStatus.PENDING:
            order.status = OrderStatus.CONFIRMED
            # Lưu lịch sử đơn hàng
            self.db.add(OrderStatusHistory(
                order_id=order.id,
                status=OrderStatus.CONFIRMED,
                note=f"Đã tạo chuyến vận chuyển #{shipment_code}"
            ))

        # Tạo mốc tracking ban đầu
        init_loc = data.initial_location or (order.pickup_address if order else "Điểm tiếp nhận đơn hàng")
        tracking = Tracking(
            shipment_id=shipment.id,
            location=init_loc,
            note=data.note or "Khởi tạo chuyến vận chuyển và phân công lộ trình",
            timestamp=datetime.now()
        )
        self.db.add(tracking)

        self.db.commit()
        self.db.refresh(shipment)
        return shipment

    def assign_driver_and_route(
        self,
        shipment: Shipment,
        driver_id: int,
        route_id: Optional[int] = None,
        note: Optional[str] = None
    ) -> Shipment:
        # Nếu đã có tài xế cũ, nhả trạng thái sẵn sàng
        if shipment.driver_id and shipment.driver_id != driver_id:
            old_driver = self.db.query(Driver).filter(Driver.id == shipment.driver_id).first()
            if old_driver:
                old_driver.is_available = True

        shipment.driver_id = driver_id
        if route_id is not None:
            shipment.route_id = route_id

        # Khóa trạng thái tài xế mới
        new_driver = self.db.query(Driver).filter(Driver.id == driver_id).first()
        if new_driver:
            new_driver.is_available = False
            driver_name = new_driver.full_name
        else:
            driver_name = f"ID #{driver_id}"

        # Ghi nhận mốc tracking
        self.db.add(Tracking(
            shipment_id=shipment.id,
            location="Trung tâm điều phối vận chuyển",
            note=note or f"Phân công tài xế {driver_name} tiếp nhận chuyến hàng",
            timestamp=datetime.now()
        ))

        self.db.commit()
        self.db.refresh(shipment)
        return shipment

    def update_shipment_status(
        self,
        shipment: Shipment,
        new_status: ShipmentStatus,
        location: Optional[str] = None,
        note: Optional[str] = None
    ) -> Shipment:
        shipment.status = new_status
        order = self.db.query(Order).filter(Order.id == shipment.order_id).first()

        loc_text = location or "Điểm trung chuyển"

        if new_status in [ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERING]:
            if not shipment.picked_up_at:
                shipment.picked_up_at = datetime.now()
            if order and order.status != OrderStatus.SHIPPING:
                order.status = OrderStatus.SHIPPING
                self.db.add(OrderStatusHistory(
                    order_id=order.id,
                    status=OrderStatus.SHIPPING,
                    note=f"Chuyến hàng {shipment.shipment_code} đang trên đường giao: {note or ''}"
                ))

        elif new_status == ShipmentStatus.COMPLETED:
            shipment.delivered_at = datetime.now()
            if order and order.status != OrderStatus.DELIVERED:
                order.status = OrderStatus.DELIVERED
                self.db.add(OrderStatusHistory(
                    order_id=order.id,
                    status=OrderStatus.DELIVERED,
                    note=f"Chuyến hàng {shipment.shipment_code} đã giao thành công đến người nhận"
                ))
            # Đồng bộ trạng thái thu tiền mặt / COD khi giao hàng thành công
            if order:
                from database.models.payment import Payment
                from shared.utils import compute_driver_collect_amount
                pay = self.db.query(Payment).filter(Payment.order_id == order.id).first()
                collect_amt = float(pay.driver_collect_amount) if pay else compute_driver_collect_amount(order)
                if (order.payment_status or "unpaid").lower() == "unpaid" and collect_amt > 0:
                    order.payment_status = "cod_collected"
                    if pay:
                        pay.status = "cod_collected"
                        pay.collected_amount = collect_amt
                        pay.collected_at = datetime.now()
            # Trả lại trạng thái sẵn sàng cho tài xế
            if shipment.driver_id:
                driver = self.db.query(Driver).filter(Driver.id == shipment.driver_id).first()
                if driver:
                    driver.is_available = True
            loc_text = location or (order.delivery_address if order else "Điểm giao hàng thành công")

        # Lưu bản ghi Tracking
        self.db.add(Tracking(
            shipment_id=shipment.id,
            location=loc_text,
            note=note or f"Cập nhật trạng thái chuyến hàng sang: {new_status.value}",
            timestamp=datetime.now()
        ))

        self.db.commit()
        self.db.refresh(shipment)
        return shipment

    def get_tracking_full_detail(self, code: str) -> Optional[Dict[str, Any]]:
        clean_code = code.strip()

        # 1. Thử tìm theo mã đơn hàng (order_code)
        order = self.db.query(Order).filter(Order.order_code == clean_code).first()
        shipment = None

        if order:
            shipment = self.db.query(Shipment).filter(Shipment.order_id == order.id).first()
        else:
            # 2. Thử tìm theo mã chuyến hàng (shipment_code)
            shipment = self.db.query(Shipment).filter(Shipment.shipment_code == clean_code).first()
            if shipment:
                order = self.db.query(Order).filter(Order.id == shipment.order_id).first()

        # Nếu không tìm thấy cả đơn lẫn chuyến
        if not order and not shipment:
            return None

        driver = None
        route = None
        timeline_list = []

        if shipment:
            if shipment.driver_id:
                driver = self.db.query(Driver).filter(Driver.id == shipment.driver_id).first()
            if shipment.route_id:
                route = self.db.query(Route).filter(Route.id == shipment.route_id).first()

            tracking_records = self.db.query(Tracking).filter(
                Tracking.shipment_id == shipment.id
            ).order_by(desc(Tracking.timestamp)).all()

            timeline_list = [
                {
                    "id": t.id,
                    "shipment_id": t.shipment_id,
                    "location": t.location,
                    "note": t.note,
                    "timestamp": t.timestamp
                } for t in tracking_records
            ]

        # Xác định bước (step 1..5) và nhãn trạng thái hiện tại
        current_status = "pending"
        current_step = 1
        status_label = "Đơn hàng đã được khởi tạo"

        if shipment:
            st = shipment.status.value if hasattr(shipment.status, "value") else str(shipment.status)
            current_status = st
            if st == ShipmentStatus.WAITING.value:
                current_step = 2
                status_label = "Chờ tài xế lấy hàng"
            elif st == ShipmentStatus.IN_TRANSIT.value:
                current_step = 3
                status_label = "Đang vận chuyển trung chuyển"
            elif st == ShipmentStatus.AT_WAREHOUSE.value:
                current_step = 3
                status_label = "Đã nhập kho trung chuyển"
            elif st == ShipmentStatus.DELIVERING.value:
                current_step = 4
                status_label = "Tài xế đang giao hàng đến người nhận"
            elif st == ShipmentStatus.COMPLETED.value:
                current_step = 5
                status_label = "Giao hàng thành công"
        elif order:
            ost = order.status.value if hasattr(order.status, "value") else str(order.status)
            current_status = ost
            if ost == OrderStatus.CANCELLED.value:
                current_step = 0
                status_label = "Đơn hàng đã bị hủy"
            else:
                current_step = 1
                status_label = "Chờ xác nhận & điều phối chuyến"

        return {
            "current_status": current_status,
            "current_step": current_step,
            "status_label": status_label,
            "order": {
                "id": order.id,
                "order_code": order.order_code,
                "customer_id": order.customer_id,
                "receiver_name": order.receiver_name,
                "receiver_phone": order.receiver_phone,
                "pickup_address": order.pickup_address,
                "delivery_address": order.delivery_address,
                "status": order.status.value if hasattr(order.status, "value") else str(order.status),
                "total_weight": order.total_weight,
                "total_cost": order.total_cost,
                "created_at": order.created_at,
            } if order else None,
            "shipment": self._enrich_shipment(shipment) if shipment else None,
            "driver": {
                "id": driver.id,
                "full_name": driver.full_name,
                "phone": driver.phone,
                "license_plate": driver.license_plate,
                "vehicle_type": driver.vehicle_type,
            } if driver else None,
            "route": {
                "id": route.id,
                "name": route.name,
                "distance": route.distance,
                "estimated_hours": route.estimated_hours,
            } if route else None,
            "timeline": timeline_list,
        }

    def add_tracking(self, data: TrackingCreate) -> Tracking:
        tracking = Tracking(
            shipment_id=data.shipment_id,
            location=data.location,
            note=data.note,
            timestamp=datetime.now()
        )
        self.db.add(tracking)
        self.db.commit()
        self.db.refresh(tracking)
        return tracking

    # ── Route & Warehouse ──
    def get_routes(self) -> List[Route]:
        return self.db.query(Route).all()

    def create_route(self, data: RouteCreate) -> Route:
        route = Route(**data.model_dump())
        self.db.add(route)
        self.db.commit()
        self.db.refresh(route)
        return route

    def get_warehouses(self) -> List[Warehouse]:
        return self.db.query(Warehouse).all()

    def create_warehouse(self, data: WarehouseCreate) -> Warehouse:
        wh = Warehouse(**data.model_dump())
        self.db.add(wh)
        self.db.commit()
        self.db.refresh(wh)
        return wh

    def get_drivers(self) -> List[Driver]:
        return self.db.query(Driver).all()
