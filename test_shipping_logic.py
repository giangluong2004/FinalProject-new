import os
import urllib.request
import urllib.error
import json
import time

GATEWAY_HOST = os.getenv("GATEWAY_HOST", "localhost:8000")
BASE_SHIPPING_URL = f"http://{GATEWAY_HOST}/api/v1/shipping"
BASE_ORDERS_URL = f"http://{GATEWAY_HOST}/api/v1/orders"


def request(url, method="GET", data=None):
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
    print("🚀 Bắt đầu kiểm thử toàn diện module Quản Lý Vận Chuyển & Tra Cứu Lộ Trình...")
    ts = int(time.time())

    # ── Test 1: Lấy danh sách tuyến đường và kho bãi ──
    print("\n--- Test 1: Lấy danh sách tuyến đường & kho bãi ---")
    st, res = request(f"{BASE_SHIPPING_URL}/routes")
    print(f"Status: {st}, Tuyến đường: {len(res.get('data', []))} tuyến")
    assert st == 200, f"Kỳ vọng 200 nhưng nhận được {st}"
    routes = res.get("data", [])
    route_id = routes[0]["id"] if routes else None

    st_wh, res_wh = request(f"{BASE_SHIPPING_URL}/warehouses")
    assert st_wh == 200
    print(f"✅ Test 1 Passed: Hệ thống có {len(routes)} tuyến đường và {len(res_wh.get('data', []))} kho bãi.")

    # ── Test 2: Lấy danh sách tài xế ──
    print("\n--- Test 2: Lấy danh sách tài xế khả dụng ---")
    st, res = request(f"{BASE_SHIPPING_URL}/drivers")
    print(f"Status: {st}, Số tài xế: {len(res.get('data', []))}")
    assert st == 200, f"Kỳ vọng 200 nhưng nhận được {st}"
    drivers = res.get("data", [])
    driver_id = drivers[0]["id"] if drivers else None
    print(f"✅ Test 2 Passed: Đã lấy được danh sách tài xế (Driver ID mẫu: {driver_id}).")

    # ── Test 3: Tạo đơn hàng mới để test điều phối ──
    print("\n--- Test 3: Tạo đơn hàng mới để phục vụ điều phối ---")
    order_payload = {
        "customer_id": 1,
        "pickup_address": "Kho A, 123 Hai Ba Trung, Q.1, TP.HCM",
        "delivery_address": "789 Tran Phu, Q.Hai Chau, Da Nang",
        "receiver_name": f"Khach Hang Test {ts}",
        "receiver_phone": "0912999888",
        "shipping_type": "standard",
        "cod_amount": 350000.0,
        "note": "Kiem tra hang truoc khi nhan",
        "items": [
            {
                "item_name": "Tai nghe bluetooth chong on",
                "quantity": 1,
                "weight": 0.35,
                "description": "Thiet bi cong nghe"
            }
        ]
    }
    st, res = request(f"{BASE_ORDERS_URL}/", method="POST", data=order_payload)
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200, f"Kỳ vọng 200 nhưng nhận được {st}"
    order_data = res.get("data", {})
    order_id = order_data["id"]
    order_code = order_data["order_code"]
    print(f"✅ Test 3 Passed: Đã tạo đơn hàng thành công với mã {order_code} (ID: {order_id}).")

    # ── Test 4: Kiểm tra đơn hàng nằm trong danh sách unassigned-orders ──
    print("\n--- Test 4: Kiểm tra danh sách đơn hàng chờ điều phối ---")
    st, res = request(f"{BASE_SHIPPING_URL}/shipments/unassigned-orders")
    assert st == 200
    unassigned = res.get("data", [])
    found_order = any(o["id"] == order_id for o in unassigned)
    assert found_order, f"Đơn hàng #{order_id} phải nằm trong danh sách unassigned-orders"
    print(f"✅ Test 4 Passed: Đơn hàng #{order_code} xuất hiện chính xác trong danh sách chờ điều phối.")

    # ── Test 5: Khởi tạo chuyến hàng (Shipment) & phân công tài xế ──
    print("\n--- Test 5: Điều phối tạo chuyến hàng mới ---")
    shipment_payload = {
        "order_id": order_id,
        "driver_id": driver_id,
        "route_id": route_id,
        "initial_location": "Kho Tong Tan Binh, TP.HCM",
        "note": "Phan cong tai xe lay hang ca chieu"
    }
    st, res = request(f"{BASE_SHIPPING_URL}/shipments", method="POST", data=shipment_payload)
    print(f"Status: {st}, Message: {res.get('message')}, Data: {res.get('data')}")
    assert st == 200, f"Kỳ vọng 200 nhưng nhận được {st}"
    shipment_data = res.get("data", {})
    shipment_id = shipment_data["id"]
    shipment_code = shipment_data["shipment_code"]
    assert shipment_code.startswith("VC"), "Mã chuyến phải bắt đầu bằng VC"
    print(f"✅ Test 5 Passed: Tạo chuyến thành công với mã {shipment_code} (ID: {shipment_id}).")

    # ── Test 6: Kiểm tra thống kê chuyến hàng ──
    print("\n--- Test 6: Kiểm tra số liệu thống kê chuyến hàng ---")
    st, res = request(f"{BASE_SHIPPING_URL}/shipments/stats")
    assert st == 200
    stats = res.get("data", {})
    assert stats.get("total", 0) >= 1, "Tổng chuyến phải >= 1"
    assert stats.get("waiting", 0) >= 1, "Số chuyến waiting phải >= 1"
    print(f"✅ Test 6 Passed: Thống kê chuyến hàng chính xác: {stats}")

    # ── Test 7: Cập nhật trạng thái chuyến hàng sang DELIVERING ──
    print("\n--- Test 7: Cập nhật tiến độ chuyến sang DELIVERING & vị trí ---")
    status_payload = {
        "status": "delivering",
        "location": "Buu cuc Quan Hai Chau, Da Nang",
        "note": "Kien hang da den buu cuc dich, tai xe dang giao hang"
    }
    st, res = request(f"{BASE_SHIPPING_URL}/shipments/{shipment_id}/status", method="PUT", data=status_payload)
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200

    # Kiểm tra trạng thái đơn hàng gốc có được đồng bộ sang shipping hay không
    st_ord, res_ord = request(f"{BASE_ORDERS_URL}/{order_id}")
    assert st_ord == 200
    order_current_st = res_ord.get("data", {}).get("status")
    assert order_current_st == "shipping", f"Kỳ vọng đơn hàng chuyển sang shipping nhưng nhận {order_current_st}"
    print("✅ Test 7 Passed: Chuyến hàng chuyển sang delivering và đơn hàng đồng bộ thành shipping thành công.")

    # ── Test 8: Bổ sung mốc lộ trình mới (Tracking Checkpoint) ──
    print("\n--- Test 8: Bổ sung mốc lộ trình trung chuyển ---")
    track_payload = {
        "shipment_id": shipment_id,
        "location": "Tren duong Nguyen Tri Phuong, Da Nang",
        "note": "Tai xe dang cach nguoi nhan khoang 1.5 km"
    }
    st, res = request(f"{BASE_SHIPPING_URL}/tracking", method="POST", data=track_payload)
    assert st == 200
    print("✅ Test 8 Passed: Bổ sung mốc hành trình thành công.")

    # ── Test 9: Tra cứu lộ trình chi tiết bằng MÃ VẬN ĐƠN (order_code) ──
    print(f"\n--- Test 9: Tra cứu lộ trình bằng mã vận đơn ({order_code}) ---")
    st, res = request(f"{BASE_SHIPPING_URL}/tracking/{order_code}")
    assert st == 200
    track_detail = res.get("data", {})
    assert track_detail.get("order", {}).get("order_code") == order_code
    assert track_detail.get("shipment", {}).get("shipment_code") == shipment_code
    assert len(track_detail.get("timeline", [])) >= 2, "Hành trình phải có ít nhất 2 mốc ghi nhận"
    assert track_detail.get("current_step") == 4, f"Kỳ vọng bước 4 nhưng nhận {track_detail.get('current_step')}"
    print(f"✅ Test 9 Passed: Tra cứu theo mã vận đơn thành công với {len(track_detail.get('timeline'))} mốc timeline.")

    # ── Test 10: Tra cứu lộ trình bằng MÃ CHUYẾN HÀNG (shipment_code) ──
    print(f"\n--- Test 10: Tra cứu lộ trình bằng mã chuyến ({shipment_code}) ---")
    st, res = request(f"{BASE_SHIPPING_URL}/tracking/{shipment_code}")
    assert st == 200
    track_by_shipment = res.get("data", {})
    assert track_by_shipment.get("shipment", {}).get("shipment_code") == shipment_code
    print("✅ Test 10 Passed: Tra cứu linh hoạt theo mã chuyến hàng thành công.")

    # ── Test 11: Hoàn thành chuyến hàng (COMPLETED) ──
    print(f"\n--- Test 11: Cập nhật hoàn thành chuyến hàng ({shipment_code}) ---")
    complete_payload = {
        "status": "completed",
        "location": "789 Tran Phu, Q.Hai Chau, Da Nang",
        "note": "Nguoi nhan da ki nhan kien hang nguyen ven va thanh toan tien COD"
    }
    st, res = request(f"{BASE_SHIPPING_URL}/shipments/{shipment_id}/status", method="PUT", data=complete_payload)
    assert st == 200

    # Kiểm tra trạng thái đơn hàng gốc chuyển sang delivered
    st_ord, res_ord = request(f"{BASE_ORDERS_URL}/{order_id}")
    assert st_ord == 200
    assert res_ord.get("data", {}).get("status") == "delivered", "Đơn hàng phải chuyển sang delivered"
    print("✅ Test 11 Passed: Hoàn tất chuyến hàng và đơn hàng tự động chuyển sang delivered thành công.")

    print("\n🎉🎉 TẤT CẢ 11/11 BÀI TEST QUẢN LÝ VẬN CHUYỂN & TRA CỨU LỘ TRÌNH ĐỀU ĐÃ PASSED HOÀN HẢO! 🎉🎉")


if __name__ == "__main__":
    run_tests()

