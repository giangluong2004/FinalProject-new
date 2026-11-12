from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    def to_dict(self):
        """Chuyển đổi ORM Model thành dictionary sạch để trả về JSON"""
        result = {}
        for c in self.__table__.columns:
            val = getattr(self, c.name)
            if hasattr(val, "value"):  # Hỗ trợ Enum
                val = val.value
            result[c.name] = val
        return result
