
// Register page logic

document.addEventListener("DOMContentLoaded", () => {
    // Nếu đã đăng nhập, tự động chuyển sang dashboard
    if (typeof redirectIfLoggedIn === "function") {
        redirectIfLoggedIn();
    }

    const form = document.getElementById("registerForm");
    const registerAlert = document.getElementById("registerAlert");
    const registerBtn = document.getElementById("registerBtn");
    const btnText = document.getElementById("btnText");
    const btnSpinner = document.getElementById("btnSpinner");

    function showAlert(message, type = "danger") {
        if (!registerAlert) return;
        registerAlert.className = `alert alert-${type}`;
        registerAlert.textContent = message;
        registerAlert.style.display = "block";
    }

    function hideAlert() {
        if (!registerAlert) return;
        registerAlert.style.display = "none";
    }

    function setLoading(isLoading) {
        if (!registerBtn) return;
        registerBtn.disabled = isLoading;
        if (btnText) btnText.style.display = isLoading ? "none" : "inline";
        if (btnSpinner) btnSpinner.style.display = isLoading ? "inline-block" : "none";
    }

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideAlert();

            const fullNameInput = document.getElementById("full_name");
            const usernameInput = document.getElementById("username");
            const emailInput = document.getElementById("email");
            const phoneInput = document.getElementById("phone");
            const roleInput = document.getElementById("role");
            const addressInput = document.getElementById("address");
            const passwordInput = document.getElementById("password");
            const confirmPasswordInput = document.getElementById("confirm_password");

            const fullName = fullNameInput ? fullNameInput.value.trim() : "";
            const username = usernameInput ? usernameInput.value.trim() : "";
            const email = emailInput ? emailInput.value.trim().toLowerCase() : "";
            const phone = phoneInput ? phoneInput.value.trim() : "";
            const role = roleInput ? roleInput.value : "customer";
            const address = addressInput ? addressInput.value.trim() : "";
            const password = passwordInput ? passwordInput.value : "";
            const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : "";

            // Client-side validations
            if (!fullName) {
                showAlert("Vui lòng nhập họ và tên của bạn");
                fullNameInput.focus();
                return;
            }

            if (!username || username.length < 3) {
                showAlert("Tên đăng nhập phải chứa ít nhất 3 ký tự");
                usernameInput.focus();
                return;
            }

            if (!/^[a-zA-Z0-9_]+$/.test(username)) {
                showAlert("Tên đăng nhập chỉ bao gồm chữ cái, chữ số và dấu gạch dưới (_)");
                usernameInput.focus();
                return;
            }

            if (!email || (typeof isValidEmail === "function" && !isValidEmail(email))) {
                showAlert("Địa chỉ email không đúng định dạng (ví dụ: user@example.com)");
                emailInput.focus();
                return;
            }

            if (!phone || (typeof isValidPhone === "function" && !isValidPhone(phone))) {
                showAlert("Số điện thoại không hợp lệ (cần 10 chữ số, bắt đầu bằng 03, 05, 07, 08, 09)");
                phoneInput.focus();
                return;
            }

            if (!password || password.length < 6) {
                showAlert("Mật khẩu phải có độ dài tối thiểu 6 ký tự");
                passwordInput.focus();
                return;
            }

            if (password !== confirmPassword) {
                showAlert("Mật khẩu xác nhận không khớp với mật khẩu");
                confirmPasswordInput.focus();
                return;
            }

            setLoading(true);

            try {
                const payload = {
                    username,
                    email,
                    password,
                    full_name: fullName,
                    phone,
                    role,
                    address
                };

                const response = await authApi.register(payload);

                showToast("Đăng ký tài khoản thành công! Đang chuyển đến trang đăng nhập...", "success", 2000);
                showAlert("Đăng ký thành công! Đang chuyển hướng...", "success");

                setTimeout(() => {
                    window.location.href = "/?auth=login";
                }, 1200);
            } catch (err) {
                console.error("Register error:", err);
                const msg = err.message || "Đăng ký không thành công. Vui lòng thử lại";
                showAlert(msg, "danger");
                showToast(msg, "error");
                setLoading(false);
            }
        });
    }
});

