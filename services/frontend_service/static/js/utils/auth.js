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
    window.location.href = "/";
}

function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = "/?auth=login";
    }
}

function redirectIfLoggedIn() {
    if (isLoggedIn()) {
        window.location.href = "/";
    }
}
function requireRoles(allowedRoles = []) {
    requireAuth();
    const user = getUser();
    const role = (user && user.role ? user.role : "").toLowerCase();
    const allowed = allowedRoles.map(r => r.toLowerCase());
    if (!user || !allowed.includes(role)) {
        alert("⚠️ Bạn không có quyền truy cập vào trang này!");
        window.location.href = "/";
    }
}

function requireAdmin() {
    requireRoles(["admin"]);
}
