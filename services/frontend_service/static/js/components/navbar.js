// Navbar component - Render dynamic auth & navigation state

function renderNavbar() {
    const navPlaceholder = document.getElementById("main-navbar");
    if (!navPlaceholder) return;

    const loggedIn = isLoggedIn();
    const user = getUser();
    const role = (user && user.role ? user.role : "").toLowerCase();

    let authHtml = "";
    if (loggedIn && user) {
        let roleName = "Khách hàng";
        let roleClass = "role-tag-customer";

        if (role === "driver") {
            roleName = "Tài xế";
            roleClass = "role-tag-driver";
        } else if (role === "admin") {
            roleName = "Quản trị";
            roleClass = "role-tag-admin";
        }

        const displayName = user.full_name || user.username;

        authHtml = `
            <div class="user-badge">
                <span>👋 <strong>${displayName}</strong></span>
                <span class="role-tag ${roleClass}">${roleName}</span>
            </div>
            <a href="/profile" class="btn-nav btn-nav-outline">Hồ sơ</a>
            <button id="logoutBtn" type="button" class="btn-nav btn-nav-danger">Đăng xuất</button>
        `;
    } else {
        authHtml = `
            <a href="/login" class="btn-nav btn-nav-outline">Đăng nhập</a>
            <a href="/register" class="btn-nav btn-nav-primary">Đăng ký</a>
        `;
    }

    let menuItemsHtml = `
        <li class="navbar-item"><a href="/dashboard">Dashboard</a></li>
        <li class="navbar-item"><a href="/orders">${role === "admin" ? "Quản lý đơn hàng" : "Đơn hàng của tôi"}</a></li>
    `;

    // CHỈ ADMIN MỚI NHÌN THẤY MENU VẬN CHUYỂN & QUẢN LÝ NGƯỜI DÙNG
    if (role === "admin") {
        menuItemsHtml += `
            <li class="navbar-item"><a href="/shipping">Vận chuyển</a></li>
            <li class="navbar-item"><a href="/users">Người dùng</a></li>
        `;
    }

    // Khách hàng và Admin đều có thể xem tra cứu lộ trình
    menuItemsHtml += `
        <li class="navbar-item"><a href="/tracking">Theo dõi đơn</a></li>
    `;

    navPlaceholder.innerHTML = `
        <nav class="navbar">
            <div class="navbar-container">
                <a href="${loggedIn ? '/dashboard' : '/'}" class="navbar-brand">
                    🚚 <span>Logistics Express</span>
                </a>
                <ul class="navbar-menu">
                    ${menuItemsHtml}
                </ul>
                <div class="navbar-auth">
                    ${authHtml}
                </div>
            </div>
        </nav>
    `;

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            if (typeof showToast === "function") {
                showToast("Đã đăng xuất tài khoản", "info");
            }
            setTimeout(() => {
                logout();
            }, 300);
        });
    }
}

document.addEventListener("DOMContentLoaded", renderNavbar);