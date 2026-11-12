from datetime import datetime


def generate_order_code() -> str:
    """Tạo mã vận đơn: VD + timestamp"""
    return "VD" + datetime.now().strftime("%Y%m%d%H%M%S")


def generate_shipment_code() -> str:
    """Tạo mã vận chuyển: VC + timestamp"""
    return "VC" + datetime.now().strftime("%Y%m%d%H%M%S")


def paginate(query, page: int = 1, size: int = 10):
    """Phân trang cho SQLAlchemy query"""
    return query.offset((page - 1) * size).limit(size)

