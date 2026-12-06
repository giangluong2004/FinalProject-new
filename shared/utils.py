from datetime import datetime
import secrets


def generate_order_code() -> str:
    """Tạo mã vận đơn duy nhất: VD + timestamp + hậu tố ngẫu nhiên"""
    suffix = secrets.token_hex(2).upper()
    return f"VD{datetime.now().strftime('%Y%m%d%H%M%S')}{suffix}"


def generate_shipment_code() -> str:
    """Tạo mã vận chuyển duy nhất: VC + timestamp + hậu tố ngẫu nhiên"""
    suffix = secrets.token_hex(2).upper()
    return f"VC{datetime.now().strftime('%Y%m%d%H%M%S')}{suffix}"


def generate_transaction_code() -> str:
    """Tạo mã giao dịch thanh toán duy nhất: PAY + timestamp + hậu tố"""
    suffix = secrets.token_hex(2).upper()
    return f"PAY{datetime.now().strftime('%Y%m%d%H%M%S')}{suffix}"


def generate_settlement_code() -> str:
    """Tạo mã chứng từ đối soát COD duy nhất: DS + timestamp + hậu tố"""
    suffix = secrets.token_hex(2).upper()
    return f"DS{datetime.now().strftime('%Y%m%d%H%M%S')}{suffix}"


def paginate(query, page: int = 1, size: int = 10):
    """Phân trang cho SQLAlchemy query"""
    return query.offset((page - 1) * size).limit(size)


def compute_driver_collect_amount(order) -> float:
    """Tính số tiền tài xế phải thu từ người nhận theo đúng nghiệp vụ giao nhận."""
    st = order.status.value if hasattr(order.status, "value") else str(order.status)
    if str(st).lower() == "cancelled":
        return 0.0
    cod = float(getattr(order, "cod_amount", 0.0) or 0.0)
    fee = float(getattr(order, "total_cost", 0.0) or 0.0)
    payer = str(getattr(order, "shipping_payer", "sender") or "sender").lower()
    pay_st = str(getattr(order, "payment_status", "unpaid") or "unpaid").lower()
    method = str(getattr(order, "payment_method", "cod") or "cod").lower()

    if payer == "receiver" and pay_st not in ("paid", "cod_collected", "settled", "refunded"):
        return round(cod + fee)
    if payer == "sender" and cod == 0.0 and pay_st == "unpaid" and method == "cod":
        return round(fee)
    return round(cod)


def compute_net_cod_return(payment) -> float:
    """Số tiền COD hoàn trả chủ hàng sau khi đối soát (trừ cước nếu người gửi chưa trả trước)."""
    cod = float(getattr(payment, "cod_amount", 0.0) or 0.0)
    if cod <= 0:
        return 0.0
    payer = str(getattr(payment, "shipping_payer", "sender") or "sender").lower()
    amount_paid = float(getattr(payment, "amount_paid", 0.0) or 0.0)
    shipping_fee = float(getattr(payment, "shipping_fee", 0.0) or 0.0)
    if payer == "sender" and amount_paid <= 0:
        return max(0.0, round(cod - shipping_fee))
    return round(cod)
