from typing import Any, Optional


def to_dict_safe(item: Any) -> Any:
    """Tự động chuyển đổi Model thành dict tránh lỗi serialize của SQLAlchemy"""
    if hasattr(item, "to_dict"):
        return item.to_dict()
    if hasattr(item, "__table__"):
        res = {}
        for c in item.__table__.columns:
            val = getattr(item, c.name)
            if hasattr(val, "value"):
                val = val.value
            res[c.name] = val
        return res
    return item


def success_response(data: Any = None, message: str = "Thành công") -> dict:
    if isinstance(data, list):
        data = [to_dict_safe(i) for i in data]
    elif data is not None:
        data = to_dict_safe(data)

    return {
        "status": True,
        "message": message,
        "data": data
    }


def error_response(message: str = "Đã xảy ra lỗi", data: Any = None) -> dict:
    return {
        "status": False,
        "message": message,
        "data": data
    }


def pagination_response(
    data: list,
    total: int,
    page: int,
    size: int,
    message: str = "Thành công"
) -> dict:
    serialized_data = [to_dict_safe(i) for i in data]
    total_pages = (total + size - 1) // size if size > 0 else 1
    return {
        "status": True,
        "message": message,
        "data": serialized_data,
        "pagination": {
            "total": total,
            "page": page,
            "size": size,
            "total_pages": total_pages
        }
    }
