import os
import urllib.request
import urllib.error
import json
import time

GATEWAY_HOST = os.getenv("GATEWAY_HOST", "localhost:8000")
BASE_AUTH_URL = f"http://{GATEWAY_HOST}/api/v1/auth"
BASE_USERS_URL = f"http://{GATEWAY_HOST}/api/v1/users"


def request(url, method="GET", data=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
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
    print("🚀 Bắt đầu kiểm thử toàn diện module Khách hàng, Tài xế và Hồ sơ cá nhân...")
    ts = int(time.time())

    # ══════════════════════════════════════════════════════════
    # PHẦN 1: HỒ SƠ TÀI KHOẢN & ĐỔI MẬT KHẨU (AUTH SERVICE)
    # ══════════════════════════════════════════════════════════
    
    # Bước 1.1: Đăng ký một tài khoản kiểm thử chuyên biệt
    test_username = f"user_prof_{ts}"
    test_email = f"user_prof_{ts}@example.com"
    old_password = "password123"
    new_password = "newpassword456"

    print(f"\n--- Test 1: Đăng ký tài khoản mới ({test_username}) ---")
    st, res = request(
        f"{BASE_AUTH_URL}/register",
        method="POST",
        data={
            "username": test_username,
            "email": test_email,
            "password": old_password,
            "full_name": "Nguyen Van Profile",
            "phone": "0987111222",
            "role": "customer"
        }
    )
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200, f"Kỳ vọng 200 nhưng nhận được {st}: {res}"
    print("✅ Test 1 Passed: Đăng ký thành công.")

    # Bước 1.2: Đăng nhập lấy access_token
    print("\n--- Test 2: Đăng nhập lấy Token ---")
    st, res = request(
        f"{BASE_AUTH_URL}/login",
        method="POST",
        data={"username": test_username, "password": old_password}
    )
    print(f"Status: {st}, Token: {bool(res.get('access_token'))}")
    assert st == 200 and "access_token" in res
    token = res["access_token"]
    print("✅ Test 2 Passed: Lấy JWT Token thành công.")

    # Bước 1.3: Xem thông tin cá nhân hiện tại
    print("\n--- Test 3: Lấy hồ sơ tài khoản (GET /api/v1/auth/me) ---")
    st, res = request(f"{BASE_AUTH_URL}/me", method="GET", token=token)
    print(f"Status: {st}, Full Name: {res.get('data', {}).get('full_name')}")
    assert st == 200
    user_info = res.get("data", {})
    assert user_info.get("username") == test_username
    assert user_info.get("full_name") == "Nguyen Van Profile"
    print("✅ Test 3 Passed: Đọc hồ sơ cá nhân chính xác.")

    # Bước 1.4: Cập nhật thông tin hồ sơ (Họ tên, SĐT, Địa chỉ)
    print("\n--- Test 4: Cập nhật hồ sơ tài khoản (PUT /api/v1/auth/me) ---")
    updated_name = "Nguyen Van Profile VIP"
    updated_phone = "0987999888"
    updated_address = "Tầng 12, Tòa nhà Bitexco, Q.1, TP.HCM"
    st, res = request(
        f"{BASE_AUTH_URL}/me",
        method="PUT",
        data={
            "full_name": updated_name,
            "phone": updated_phone,
            "address": updated_address
        },
        token=token
    )
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    data = res.get("data", {})
    assert data.get("full_name") == updated_name
    assert data.get("phone") == updated_phone
    assert data.get("address") == updated_address
    print("✅ Test 4 Passed: Cập nhật hồ sơ thành công.")

    # Bước 1.5: Đổi mật khẩu với mật khẩu cũ sai -> Phải trả về lỗi 401
    print("\n--- Test 5: Đổi mật khẩu với mật khẩu cũ không đúng (Kỳ vọng 401) ---")
    st, res = request(
        f"{BASE_AUTH_URL}/change-password",
        method="POST",
        data={
            "current_password": "wrong_password_abc",
            "new_password": new_password
        },
        token=token
    )
    print(f"Status: {st}, Detail: {res.get('detail')}")
    assert st == 401, f"Kỳ vọng 401 nhưng nhận được {st}"
    print("✅ Test 5 Passed: Bắt lỗi mật khẩu cũ sai chính xác.")

    # Bước 1.6: Đổi mật khẩu thành công
    print("\n--- Test 6: Đổi mật khẩu sang mật khẩu mới ---")
    st, res = request(
        f"{BASE_AUTH_URL}/change-password",
        method="POST",
        data={
            "current_password": old_password,
            "new_password": new_password
        },
        token=token
    )
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    print("✅ Test 6 Passed: Đổi mật khẩu thành công.")

    # Bước 1.7: Đăng nhập lại với mật khẩu mới
    print("\n--- Test 7: Đăng nhập lại với mật khẩu mới ---")
    st, res = request(
        f"{BASE_AUTH_URL}/login",
        method="POST",
        data={"username": test_username, "password": new_password}
    )
    print(f"Status: {st}, Đăng nhập thành công với mật khẩu mới!")
    assert st == 200 and "access_token" in res
    print("✅ Test 7 Passed: Xác thực mật khẩu mới hoàn hảo.")

    # ══════════════════════════════════════════════════════════
    # PHẦN 2: THỐNG KÊ, KHÁCH HÀNG & TÀI XẾ (USER SERVICE)
    # ══════════════════════════════════════════════════════════

    # Bước 2.1: Lấy thống kê tổng quan
    print("\n--- Test 8: Lấy thống kê hệ thống (GET /api/v1/users/stats) ---")
    st, res = request(f"{BASE_USERS_URL}/stats")
    print(f"Status: {st}, Stats: {res.get('data')}")
    assert st == 200
    stats = res.get("data", {})
    assert "total_users" in stats
    assert "total_customers" in stats
    assert "total_drivers" in stats
    assert "available_drivers" in stats
    print(f"✅ Test 8 Passed: Thống kê: Tổng {stats['total_users']} users | {stats['total_customers']} khách | {stats['total_drivers']} tài xế.")

    # Bước 2.2: Lấy danh sách khách hàng & tìm kiếm
    print("\n--- Test 9: Lấy danh sách khách hàng (GET /api/v1/users/customers) ---")
    st, res = request(f"{BASE_USERS_URL}/customers?page=1&limit=5")
    print(f"Status: {st}, Tổng số khách hàng: {res.get('total')}")
    assert st == 200
    customers = res.get("data", [])
    print(f"✅ Test 9 Passed: Lấy thành công {len(customers)} khách hàng trang đầu tiên.")

    # Bước 2.3: Tạo khách hàng mới
    print("\n--- Test 10: Tạo khách hàng mới (POST /api/v1/users/customers) ---")
    cust_username = f"cust_api_{ts}"
    cust_email = f"cust_api_{ts}@example.com"
    st, res = request(
        f"{BASE_USERS_URL}/customers",
        method="POST",
        data={
            "username": cust_username,
            "email": cust_email,
            "password": "password123",
            "full_name": f"Khách Hàng Doanh Nghiệp {ts}",
            "phone": "0933112233",
            "address": "456 Nguyen Trai, Q.5, TP.HCM"
        }
    )
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    created_customer = res.get("data", {})
    cust_id = created_customer.get("id")
    assert cust_id is not None
    print(f"✅ Test 10 Passed: Tạo khách hàng thành công với ID = {cust_id}.")

    # Bước 2.4: Xem chi tiết và cập nhật khách hàng
    print(f"\n--- Test 11: Cập nhật khách hàng ID {cust_id} (PUT /api/v1/users/customers/{cust_id}) ---")
    st, res = request(
        f"{BASE_USERS_URL}/customers/{cust_id}",
        method="PUT",
        data={
            "full_name": f"Khách Hàng VIP {ts}",
            "phone": "0933999999",
            "address": "Tầng 12, Tòa nhà Bitexco, Q.1, TP.HCM"
        }
    )
    print(f"Status: {st}, Updated Address: {res.get('data', {}).get('address')}")
    assert st == 200
    assert res.get("data", {}).get("address") == "Tầng 12, Tòa nhà Bitexco, Q.1, TP.HCM"
    print("✅ Test 11 Passed: Cập nhật thông tin khách hàng thành công.")

    # Bước 2.5: Tìm kiếm khách hàng theo từ khóa
    print(f"\n--- Test 12: Tìm kiếm khách hàng với từ khóa ---")
    st, res = request(f"{BASE_USERS_URL}/customers?keyword=VIP")
    print(f"Status: {st}, Tìm thấy: {len(res.get('data', []))} kết quả")
    assert st == 200
    print("✅ Test 12 Passed: Tìm kiếm khách hàng hoạt động tốt.")

    # Bước 2.6: Lấy danh sách tài xế
    print("\n--- Test 13: Lấy danh sách tài xế (GET /api/v1/users/drivers) ---")
    st, res = request(f"{BASE_USERS_URL}/drivers?page=1&limit=5")
    print(f"Status: {st}, Tổng số tài xế: {res.get('total')}")
    assert st == 200
    drivers = res.get("data", [])
    print(f"✅ Test 13 Passed: Lấy danh sách tài xế thành công.")

    # Bước 2.7: Tạo tài xế mới
    print("\n--- Test 14: Tạo tài xế mới (POST /api/v1/users/drivers) ---")
    driver_username = f"driver_api_{ts}"
    driver_email = f"driver_api_{ts}@example.com"
    st, res = request(
        f"{BASE_USERS_URL}/drivers",
        method="POST",
        data={
            "username": driver_username,
            "email": driver_email,
            "password": "password123",
            "full_name": f"Tai Xe Duong Dai {ts}",
            "phone": "0909555666",
            "license_plate": f"51C-{ts % 100000:05d}",
            "vehicle_type": "truck_5t",
            "is_available": True
        }
    )
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    created_driver = res.get("data", {})
    driver_id = created_driver.get("id")
    assert driver_id is not None
    print(f"✅ Test 14 Passed: Tạo tài xế thành công với ID = {driver_id}.")

    # Bước 2.8: Đổi trạng thái khả dụng của tài xế (toggle availability)
    print(f"\n--- Test 15: Chuyển trạng thái tài xế sang BẬN (is_available = False) ---")
    st, res = request(
        f"{BASE_USERS_URL}/drivers/{driver_id}/availability",
        method="PUT",
        data={"is_available": False}
    )
    print(f"Status: {st}, is_available: {res.get('data', {}).get('is_available')}")
    assert st == 200
    assert res.get("data", {}).get("is_available") is False
    print("✅ Test 15 Passed: Chuyển trạng thái sang BẬN thành công.")

    print(f"\n--- Test 16: Chuyển lại trạng thái tài xế sang SẴN SÀNG (is_available = True) ---")
    st, res = request(
        f"{BASE_USERS_URL}/drivers/{driver_id}/availability",
        method="PUT",
        data={"is_available": True}
    )
    print(f"Status: {st}, is_available: {res.get('data', {}).get('is_available')}")
    assert st == 200
    assert res.get("data", {}).get("is_available") is True
    print("✅ Test 16 Passed: Chuyển lại trạng thái SẴN SÀNG thành công.")

    # Bước 2.9: Cập nhật thông tin phương tiện tài xế
    print(f"\n--- Test 17: Cập nhật phương tiện của tài xế ID {driver_id} ---")
    st, res = request(
        f"{BASE_USERS_URL}/drivers/{driver_id}",
        method="PUT",
        data={
            "full_name": f"Bác Tài Chuyên Nghiệp {ts}",
            "vehicle_type": "container"
        }
    )
    print(f"Status: {st}, Vehicle: {res.get('data', {}).get('vehicle_type')}")
    assert st == 200
    assert res.get("data", {}).get("vehicle_type") == "container"
    print("✅ Test 17 Passed: Cập nhật thông tin tài xế thành công.")

    # Bước 2.10: Xóa mềm / dọn dẹp kiểm thử
    print(f"\n--- Test 18: Xóa tài xế kiểm thử ID {driver_id} ---")
    st, res = request(f"{BASE_USERS_URL}/drivers/{driver_id}", method="DELETE")
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    print("✅ Test 18 Passed: Xóa tài xế thành công.")

    print(f"\n--- Test 19: Xóa khách hàng kiểm thử ID {cust_id} ---")
    st, res = request(f"{BASE_USERS_URL}/customers/{cust_id}", method="DELETE")
    print(f"Status: {st}, Message: {res.get('message')}")
    assert st == 200
    print("✅ Test 19 Passed: Xóa khách hàng thành công.")

    print("\n" + "=" * 65)
    print("🎉 TẤT CẢ 19/19 TESTS MODULE USER & PROFILE ĐÃ VƯỢT QUA XUẤT SẮC!")
    print("=" * 65)


if __name__ == "__main__":
    run_tests()
