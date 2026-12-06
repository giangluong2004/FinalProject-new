from enum import Enum


class OrderStatus(str, Enum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    PICKING_UP = "picking_up"
    SHIPPING = "shipping"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class ShipmentStatus(str, Enum):
    WAITING = "waiting"
    IN_TRANSIT = "in_transit"
    AT_WAREHOUSE = "at_warehouse"
    DELIVERING = "delivering"
    COMPLETED = "completed"


class UserRole(str, Enum):
    ADMIN = "admin"
    CUSTOMER = "customer"
    DRIVER = "driver"


class NotificationType(str, Enum):
    EMAIL = "email"
    SMS = "sms"
    SYSTEM = "system"


class ShippingPayer(str, Enum):
    SENDER = "sender"
    RECEIVER = "receiver"


class PaymentMethod(str, Enum):
    COD = "cod"
    BANK_QR = "bank_qr"
    E_WALLET = "e_wallet"


class PaymentStatus(str, Enum):
    UNPAID = "unpaid"
    PAID = "paid"
    COD_COLLECTED = "cod_collected"
    SETTLED = "settled"
    REFUNDED = "refunded"

