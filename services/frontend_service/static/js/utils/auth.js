// Auth utils - Token & User Session Management

function saveToken(token) {
    localStorage.setItem("access_token", token);
}

function getToken() {
    return localStorage.getItem("access_token");
}

function removeToken() {
    localStorage.removeItem("access_token");
}

function saveUser(user) {
    if (user) {
        localStorage.setItem("current_user", JSON.stringify(user));
    }
}

function getUser() {
    try {
        const userStr = localStorage.getItem("current_user");
        return userStr ? JSON.parse(userStr) : null;
    } catch (e) {
        return null;
    }
}

function removeUser() {
    localStorage.removeItem("current_user");
}

function saveAuth(token, user) {
    saveToken(token);
    saveUser(user);
}

function clearAuth() {
    removeToken();
    removeUser();
}

function isLoggedIn() {
    return !!getToken();
}

function logout() {
    clearAuth();
    window.location.href = "/login";
}

function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = "/login";
    }
}

function redirectIfLoggedIn() {
    if (isLoggedIn()) {
        window.location.href = "/dashboard";
    }
}
function requireAdmin() {
    requireAuth(); // Bắt buộc phải đăng nhập trước
    const user = getUser();
    if (!user || (user.role || "").toLowerCase() !== "admin") {
        alert("⚠️ Bạn không có quyền truy cập vào trang quản trị này!");
        window.location.href = "/dashboard";
    }
}
