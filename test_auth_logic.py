import urllib.request
import urllib.error
import json
import time

BASE_URL = "http://gateway:8000/api/v1/auth"


def request(method, path, data=None, token=None):
    url = f"{BASE_URL}{path}"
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
    print("🚀 Bắt đầu kiểm thử toàn diện Auth Service...")
    ts = int(time.time())

    # Test 1: Đăng ký với username trùng lặp (testcustomer đã có sẵn)
    print("\n--- Test 1: Kiểm tra chống trùng username ---")
    status, res = request("POST", "/register", {
        "username": "testcustomer",
        "email": f"diff_{ts}@example.com",
        "password": "password123",
        "full_name": "Different Name",
        "phone": "0987654322",
        "role": "customer"
    })
    print(f"Status: {status}, Detail: {res.get('detail')}")
    assert status == 409, f"Kỳ vọng 409 nhưng nhận được {status}"
    assert "Tên đăng nhập đã tồn tại" in res.get("detail", ""), "Thông báo lỗi không đúng"
    print("✅ Test 1 Passed: Đã chặn trùng username thành công.")

    # Test 2: Đăng ký với email trùng lặp (testcustomer@example.com đã có sẵn)
    print("\n--- Test 2: Kiểm tra chống trùng email ---")
    status, res = request("POST", "/register", {
        "username": f"new_user_{ts}",
        "email": "testcustomer@example.com",
        "password": "password123",
        "full_name": "Different Name",
        "phone": "0987654322",
        "role": "customer"
    })
    print(f"Status: {status}, Detail: {res.get('detail')}")
    assert status == 409, f"Kỳ vọng 409 nhưng nhận được {status}"
    assert "Email này đã được sử dụng" in res.get("detail", ""), "Thông báo lỗi không đúng"
    print("✅ Test 2 Passed: Đã chặn trùng email thành công.")

    # Test 3: Đăng ký mật khẩu quá ngắn (< 6 ký tự)
    print("\n--- Test 3: Kiểm tra mật khẩu quá ngắn ---")
    status, res = request("POST", "/register", {
        "username": f"short_{ts}",
        "email": f"short_{ts}@example.com",
        "password": "123",
        "full_name": "Short Pass User",
        "phone": "0987654323",
        "role": "customer"
    })
    print(f"Status: {status}, Detail: {res.get('detail')}")
    assert status == 400, f"Kỳ vọng 400 nhưng nhận được {status}"
    print("✅ Test 3 Passed: Đã chặn mật khẩu ngắn thành công.")

    # Test 4: Đăng ký tài xế mới (role: driver)
    driver_user = f"driver_{ts}"
    driver_email = f"driver_{ts}@example.com"
    print(f"\n--- Test 4: Đăng ký tài khoản tài xế mới ({driver_user}) ---")
    status, res = request("POST", "/register", {
        "username": driver_user,
        "email": driver_email,
        "password": "password123",
        "full_name": "Bác Tài Siêu Đẳng",
        "phone": "0911223344",
        "role": "driver"
    })
    print(f"Status: {status}, Message: {res.get('message')}, Role: {res.get('data', {}).get('role')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    assert res.get("data", {}).get("role") == "driver", "Vai trò không phải driver"
    print("✅ Test 4 Passed: Đăng ký tài xế thành công.")

    # Test 5: Đăng nhập bằng Username
    print("\n--- Test 5: Đăng nhập bằng Username ---")
    status, res = request("POST", "/login", {
        "username": "testcustomer",
        "password": "password123"
    })
    print(f"Status: {status}, TokenType: {res.get('token_type')}, User: {res.get('user', {}).get('username')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    assert "access_token" in res, "Không có access_token"
    customer_token = res["access_token"]
    print("✅ Test 5 Passed: Đăng nhập bằng username thành công.")

    # Test 6: Đăng nhập bằng Email
    print("\n--- Test 6: Đăng nhập bằng Email ---")
    status, res = request("POST", "/login", {
        "username": "testcustomer@example.com",
        "password": "password123"
    })
    print(f"Status: {status}, User: {res.get('user', {}).get('username')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    assert "access_token" in res, "Không có access_token"
    print("✅ Test 6 Passed: Đăng nhập bằng email thành công.")

    # Test 7: Đăng nhập sai mật khẩu
    print("\n--- Test 7: Đăng nhập sai mật khẩu ---")
    status, res = request("POST", "/login", {
        "username": "testcustomer",
        "password": "wrongpassword"
    })
    print(f"Status: {status}, Detail: {res.get('detail')}")
    assert status == 401, f"Kỳ vọng 401 nhưng nhận được {status}"
    assert "Tài khoản hoặc mật khẩu không chính xác" in res.get("detail", "")
    print("✅ Test 7 Passed: Bắt lỗi sai mật khẩu thành công.")

    # Test 8: Gọi GET /me với Bearer Token hợp lệ
    print("\n--- Test 8: Xác thực token và lấy thông tin với GET /me ---")
    status, res = request("GET", "/me", token=customer_token)
    print(f"Status: {status}, Profile: {res.get('data')}")
    assert status == 200, f"Kỳ vọng 200 nhưng nhận được {status}"
    assert res.get("data", {}).get("username") == "testcustomer"
    print("✅ Test 8 Passed: Endpoint /me hoạt động chính xác.")

    # Test 9: Gọi GET /me với token không hợp lệ
    print("\n--- Test 9: Gọi /me với token không hợp lệ ---")
    status, res = request("GET", "/me", token="invalid_jwt_token_12345")
    print(f"Status: {status}, Detail: {res.get('detail')}")
    assert status == 401, f"Kỳ vọng 401 nhưng nhận được {status}"
    print("✅ Test 9 Passed: Chặn token không hợp lệ thành công.")

    print("\n🎉 TẤT CẢ 9/9 TESTS ĐỀU ĐÃ VƯỢT QUA XUẤT SẮC!")


if __name__ == "__main__":
    run_tests()
