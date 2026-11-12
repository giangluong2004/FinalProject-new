// Login page logic

document.addEventListener("DOMContentLoaded", () => {
    // Nếu đã đăng nhập, tự động chuyển hướng sang dashboard
    if (typeof redirectIfLoggedIn === "function") {
        redirectIfLoggedIn();
    }

    const form = document.getElementById("loginForm");
    const loginAlert = document.getElementById("loginAlert");
    const loginBtn = document.getElementById("loginBtn");
    const btnText = document.getElementById("btnText");
    const btnSpinner = document.getElementById("btnSpinner");

    function showAlert(message, type = "danger") {
        if (!loginAlert) return;
        loginAlert.className = `alert alert-${type}`;
        loginAlert.textContent = message;
        loginAlert.style.display = "block";
    }

    function hideAlert() {
        if (!loginAlert) return;
        loginAlert.style.display = "none";
    }

    function setLoading(isLoading) {
        if (!loginBtn) return;
        loginBtn.disabled = isLoading;
        if (btnText) btnText.style.display = isLoading ? "none" : "inline";
        if (btnSpinner) btnSpinner.style.display = isLoading ? "inline-block" : "none";
    }

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            hideAlert();

            const usernameInput = document.getElementById("username");
            const passwordInput = document.getElementById("password");

            const username = usernameInput ? usernameInput.value.trim() : "";
            const password = passwordInput ? passwordInput.value : "";

            if (!username) {
                showAlert("Vui lòng nhập tên đăng nhập hoặc email");
                usernameInput.focus();
                return;
            }

            if (!password) {
                showAlert("Vui lòng nhập mật khẩu");
                passwordInput.focus();
                return;
            }

            setLoading(true);

            try {
                const response = await authApi.login(username, password);

                if (response && response.access_token) {
                    saveAuth(response.access_token, response.user);
                    showToast("Đăng nhập thành công! Đang chuyển hướng...", "success");

                    setTimeout(() => {
                        window.location.href = "/dashboard";
                    }, 600);
                } else {
                    throw new Error("Không nhận được token từ máy chủ");
                }
            } catch (err) {
                console.error("Login failed:", err);
                const msg = err.message || "Tài khoản hoặc mật khẩu không chính xác";
                showAlert(msg, "danger");
                showToast(msg, "error");
                setLoading(false);
            }
        });
    }
});
