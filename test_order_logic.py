import urllib.request
import urllib.error
import json

BASE_URL = "http://gateway:8000/api/v1/orders"


def request(method, path, data=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    encoded_data = json.dumps(data).encode() if data else None
    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            body = resp.read().decode()
            return resp.status, json.loads(body)
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body}


def run_tests():
    print("🚀 Bắt đầu kiểm thử nghiệp vụ Order Service...")

    # Test 1: Tạo đơn hàng mới hợp lệ với 2 mặt hàng
    print("\n--- Test 1: Tạo vận đơn mới hợp lệ ---")
    payload = {
        "customer_id": 1,
        "pickup_address": "Kho A, 123 Nguyen Trai, Q.1, TP.HCM",
        "delivery_address": "456 Le Duan, Q.Hai Chau, Da Nang",
        "receiver_name": "Tran Van B",
        "receiver_phone": "0909123456",
        "shipping_type": "standard",
        "cod_amount": 250000.0,
        "note": "Giao giờ hành chính, gọi trước 15 phút",
        "items": [
            {
                "item_name": "Áo sơ mi nam cao cấp",
                "quantity": 2,
                "weight": 0.4,
                "description": "Quần áo thời trang"
            },
            {
                "item_name": "Giày thể thao",
                "quantity": 1,
                "weight": 0.8,
                "description": "Giày size 42"
            }
        ]
    }
    status, res = request("POST", "/", payload)
    print(f"Status: {status}, Message: {res.get('message')}, Data: {res.get('data')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    order_data = res.get("data", {})
    assert "order_code" in order_data, "Không có mã order_code"
    assert order_data["order_code"].startswith("VD"), "Mã đơn không bắt đầu bằng VD"
    order_id = order_data["id"]
    print(f"✅ Test 1 Passed: Tạo đơn thành công với mã {order_data['order_code']}.")

    # Test 2: Lấy chi tiết đơn hàng kèm danh sách mặt hàng và lịch sử
    print(f"\n--- Test 2: Lấy chi tiết đơn hàng (ID: {order_id}) ---")
    status, res = request("GET", f"/{order_id}")
    print(f"Status: {status}, Order Code: {res.get('data', {}).get('order_code')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    detail = res.get("data", {})
    assert len(detail.get("items", [])) == 2, f"Kỳ vọng 2 mặt hàng nhưng có {len(detail.get('items', []))}"
    assert len(detail.get("history", [])) >= 1, "Kỳ vọng có ít nhất 1 bản ghi lịch sử"
    assert detail["receiver_name"] == "Tran Van B"
    print("✅ Test 2 Passed: Lấy chi tiết đơn hàng đầy đủ items và history.")

    # Test 3: Lấy thống kê số lượng đơn hàng
    print("\n--- Test 3: Lấy thống kê đơn hàng ---")
    status, res = request("GET", "/stats")
    print(f"Status: {status}, Stats: {res.get('data')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    stats = res.get("data", {})
    assert stats.get("total_orders", 0) >= 1, "Tổng số đơn phải >= 1"
    assert stats.get("pending", 0) >= 1, "Số đơn pending phải >= 1"
    print("✅ Test 3 Passed: Thống kê số lượng đơn hàng chính xác.")

    # Test 4: Lọc và tìm kiếm danh sách đơn hàng
    print("\n--- Test 4: Lọc đơn hàng theo trạng thái pending ---")
    status, res = request("GET", "/?status=pending&page=1&size=5")
    print(f"Status: {status}, Total: {res.get('pagination', {}).get('total')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    orders = res.get("data", [])
    assert len(orders) >= 1, "Phải có ít nhất 1 đơn pending"
    print("✅ Test 4 Passed: Lọc đơn hàng thành công.")

    # Test 5: Hủy đơn hàng an toàn
    print(f"\n--- Test 5: Hủy đơn hàng (ID: {order_id}) ---")
    status, res = request("POST", f"/{order_id}/cancel")
    print(f"Status: {status}, Message: {res.get('message')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    
    # Kiểm tra lại trạng thái sau khi hủy
    status, res = request("GET", f"/{order_id}")
    assert res.get("data", {}).get("status") == "cancelled", "Trạng thái đơn không phải cancelled"
    print("✅ Test 5 Passed: Hủy đơn hàng thành công.")

    print("\n🎉 TẤT CẢ CÁC BÀI TEST NGHIỆP VỤ ORDER SERVICE ĐỀU PASSED!")


if __name__ == "__main__":
    run_tests()

