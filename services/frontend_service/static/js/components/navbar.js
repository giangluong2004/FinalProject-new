// Navbar component - Clean single-line layout with user dropdown & mobile drawer

function escapeNavHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function renderNavbar() {
    const navPlaceholder = document.getElementById("main-navbar");
    if (!navPlaceholder) return;

    const loggedIn = typeof isLoggedIn === "function" && isLoggedIn();
    const user = typeof getUser === "function" ? getUser() : null;
    const role = (user && user.role ? user.role : "").toLowerCase();
    const currentPath = window.location.pathname;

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

        const displayName = user.full_name || user.username || "Người dùng";
        const initial = displayName.trim().charAt(0).toUpperCase() || "U";
        const subText = user.email || user.username || "";

        authHtml = `
            <div class="nav-user-menu-wrap">
                <button type="button" class="user-pill-btn" id="navUserPillBtn" aria-expanded="false">
                    <span class="nav-user-avatar">${escapeNavHtml(initial)}</span>
                    <span class="nav-user-name">${escapeNavHtml(displayName)}</span>
                    <span class="role-tag ${roleClass}">${roleName}</span>
                    <i class="fa-solid fa-chevron-down" style="font-size: 11px; color: #64748b;"></i>
                </button>
                <div class="nav-user-dropdown" id="navUserDropdown">
                    <div class="nav-dropdown-header">
                        <div class="nav-dropdown-title">${escapeNavHtml(displayName)}</div>
                        <div class="nav-dropdown-sub">${escapeNavHtml(subText)}</div>
                    </div>
                    <a href="/" class="nav-dropdown-item">
                        <i class="fa-solid fa-house"></i> Trang chủ tổng quan
                    </a>
                    <a href="/orders" class="nav-dropdown-item">
                        <i class="fa-solid fa-boxes-stacked"></i> ${role === "admin" ? "Quản lý đơn hàng" : "Đơn hàng của tôi"}
                    </a>
                    <a href="/profile" class="nav-dropdown-item" id="navProfileLink">
                        <i class="fa-solid fa-user-gear"></i> Hồ sơ tài khoản
                    </a>
                    <button id="logoutBtn" type="button" class="nav-dropdown-item danger">
                        <i class="fa-solid fa-arrow-right-from-bracket"></i> Đăng xuất
                    </button>
                </div>
            </div>
        `;
    } else {
        authHtml = `
            <a href="/login" class="btn-nav btn-nav-outline" id="navLoginBtn">
                <i class="fa-solid fa-right-to-bracket"></i> Đăng nhập
            </a>
            <a href="/register" class="btn-nav btn-nav-primary" id="navRegisterBtn">
                <i class="fa-solid fa-user-plus"></i> Đăng ký
            </a>
        `;
    }

    const navLinks = loggedIn
        ? [
            { href: "/", icon: "fa-house", label: "Trang chủ" },
            { href: "/orders", icon: "fa-boxes-stacked", label: role === "admin" ? "Đơn hàng" : "Đơn của tôi" },
        ]
        : [
            { href: "/", icon: "fa-house", label: "Trang chủ" },
        ];

    if (loggedIn && (role === "admin" || role === "driver")) {
        navLinks.push({ href: "/shipping", icon: "fa-route", label: "Vận chuyển" });
    }
    if (loggedIn) {
        navLinks.push({
            href: "/payments",
            icon: "fa-wallet",
            label: role === "driver" ? "Thu hộ COD" : "Thanh toán"
        });
    }
    if (loggedIn && role === "admin") {
        navLinks.push({ href: "/users", icon: "fa-users", label: "Người dùng" });
    }
    navLinks.push({ href: "/tracking", icon: "fa-location-crosshairs", label: "Tra cứu" });

    const desktopItemsHtml = navLinks.map(item => {
        const isActive = item.href === "/" ? currentPath === "/" : currentPath.startsWith(item.href);
        return `
            <li class="navbar-item">
                <a href="${item.href}" class="${isActive ? "active" : ""}">
                    <i class="fa-solid ${item.icon}"></i>
                    <span>${item.label}</span>
                </a>
            </li>
        `;
    }).join("");

    const mobileItemsHtml = navLinks.map(item => `
        <li>
            <a href="${item.href}">
                <i class="fa-solid ${item.icon}" style="width: 18px; color: var(--primary);"></i>
                <span>${item.label}</span>
            </a>
        </li>
    `).join("");

    navPlaceholder.innerHTML = `
        <nav class="navbar">
            <div class="navbar-container">
                <a href="/" class="navbar-brand">
                    <span class="navbar-brand-icon"><i class="fa-solid fa-truck-fast"></i></span>
                    <span class="navbar-brand-text">Logistics <span>Express</span></span>
                </a>

                <ul class="navbar-menu">
                    ${desktopItemsHtml}
                </ul>

                <div class="navbar-auth">
                    ${authHtml}
                    <button type="button" class="navbar-mobile-toggle" id="navMobileToggle" aria-label="Mở menu">
                        <i class="fa-solid fa-bars"></i>
                    </button>
                </div>
            </div>

            <div class="navbar-mobile-drawer" id="navMobileDrawer">
                <ul class="navbar-mobile-list">
                    ${mobileItemsHtml}
                </ul>
            </div>
        </nav>
    `;

    const pillBtn = document.getElementById("navUserPillBtn");
    const userDropdown = document.getElementById("navUserDropdown");
    if (pillBtn && userDropdown) {
        pillBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = userDropdown.classList.toggle("open");
            pillBtn.setAttribute("aria-expanded", String(isOpen));
        });
        document.addEventListener("click", (e) => {
            if (!userDropdown.contains(e.target) && !pillBtn.contains(e.target)) {
                userDropdown.classList.remove("open");
                pillBtn.setAttribute("aria-expanded", "false");
            }
        });
    }

    const mobileToggle = document.getElementById("navMobileToggle");
    const mobileDrawer = document.getElementById("navMobileDrawer");
    if (mobileToggle && mobileDrawer) {
        mobileToggle.addEventListener("click", () => {
            mobileDrawer.classList.toggle("open");
        });
    }

    const profileLink = document.getElementById("navProfileLink");
    if (profileLink) {
        profileLink.addEventListener("click", (e) => {
            if (typeof openProfileModal === "function") {
                e.preventDefault();
                if (userDropdown) userDropdown.classList.remove("open");
                if (pillBtn) pillBtn.setAttribute("aria-expanded", "false");
                openProfileModal("profile");
            }
        });
    }

    const navLoginBtn = document.getElementById("navLoginBtn");
    if (navLoginBtn) {
        navLoginBtn.addEventListener("click", (e) => {
            if (typeof openAuthModal === "function") {
                e.preventDefault();
                openAuthModal("login");
            }
        });
    }

    const navRegisterBtn = document.getElementById("navRegisterBtn");
    if (navRegisterBtn) {
        navRegisterBtn.addEventListener("click", (e) => {
            if (typeof openAuthModal === "function") {
                e.preventDefault();
                openAuthModal("register");
            }
        });
    }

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

    if (typeof renderSiteFooter === "function") {
        renderSiteFooter();
    }
}

function renderSiteFooter() {
    const footerEl = document.getElementById("site-footer");
    if (!footerEl) return;

    const loggedIn = typeof isLoggedIn === "function" && isLoggedIn();
    const user = typeof getUser === "function" ? getUser() : null;
    const role = (user && user.role ? user.role : "").toLowerCase();

    let accountTitle = "Truy Cập Nhanh";
    let accountLinksHtml = `
        <li><a href="/login" onclick="if(typeof openAuthModal==='function'){event.preventDefault();openAuthModal('login');}"><i class="fa-solid fa-right-to-bracket"></i> Đăng nhập</a></li>
        <li><a href="/register" onclick="if(typeof openAuthModal==='function'){event.preventDefault();openAuthModal('register');}"><i class="fa-solid fa-user-plus"></i> Đăng ký tài khoản</a></li>
        <li><a href="/tracking"><i class="fa-solid fa-location-crosshairs"></i> Tra cứu hành trình</a></li>
    `;
    let sessionHtml = `<i class="fa-solid fa-headset"></i><span>Tra cứu vận đơn công khai 24/7</span>`;

    if (loggedIn && user) {
        accountTitle = "Không Gian Làm Việc";
        accountLinksHtml = `
            <li><a href="/"><i class="fa-solid fa-house"></i> Trang chủ tổng quan</a></li>
            <li><a href="/orders"><i class="fa-solid fa-boxes-stacked"></i> Danh sách vận đơn</a></li>
        `;
        if (role === "admin" || role === "driver") {
            accountLinksHtml += `<li><a href="/shipping"><i class="fa-solid fa-route"></i> Quản lý vận chuyển</a></li>`;
        } else {
            accountLinksHtml += `<li><a href="/orders/create" onclick="if(typeof openCreateOrderModal==='function'){event.preventDefault();openCreateOrderModal();}"><i class="fa-solid fa-circle-plus"></i> Tạo vận đơn mới</a></li>`;
        }
        accountLinksHtml += `<li><a href="/payments"><i class="fa-solid fa-wallet"></i> ${role === "driver" ? "Thu hộ COD" : "Thanh toán &amp; Đối soát"}</a></li>`;
        accountLinksHtml += `<li><a href="/profile" onclick="if(typeof openProfileModal==='function'){event.preventDefault();openProfileModal('profile');}"><i class="fa-solid fa-user-gear"></i> Hồ sơ tài khoản</a></li>`;

        const roleMap = { admin: "Quản trị viên", driver: "Tài xế", customer: "Khách hàng" };
        const roleText = roleMap[role] || "Thành viên";
        const nameText = escapeNavHtml(user.full_name || user.username || "Bạn");
        sessionHtml = `<i class="fa-solid fa-circle-check"></i><span>Đang đăng nhập: ${nameText} (${roleText})</span>`;
    }

    footerEl.innerHTML = `
        <div class="footer-container">
            <div class="footer-grid">
                <div>
                    <div class="footer-brand">
                        <span class="footer-brand-icon"><i class="fa-solid fa-truck-fast"></i></span>
                        <span>Logistics <em>Express</em></span>
                    </div>
                    <p class="footer-about">
                        Nền tảng Quản lý Vận đơn &amp; Vận chuyển kiến trúc Microservices, hỗ trợ điều phối tài xế và tra cứu lộ trình minh bạch theo từng chặng.
                    </p>
                    <div class="footer-hub-pill">
                        <i class="fa-solid fa-circle-dot"></i>
                        <span>Mạng lưới Bắc · Trung · Nam đang hoạt động</span>
                    </div>
                </div>

                <div>
                    <h4 class="footer-col-title">Dịch Vụ &amp; Tra Cứu</h4>
                    <ul class="footer-col-list">
                        <li><a href="/tracking"><i class="fa-solid fa-location-crosshairs"></i> Tra cứu hành trình</a></li>
                        <li><a href="/#calculatorSection"><i class="fa-solid fa-calculator"></i> Ước tính cước phí</a></li>
                        <li><a href="/#workflowSection"><i class="fa-solid fa-diagram-project"></i> Quy trình giao nhận</a></li>
                    </ul>
                </div>

                <div>
                    <h4 class="footer-col-title">${accountTitle}</h4>
                    <ul class="footer-col-list">${accountLinksHtml}</ul>
                </div>

                <div>
                    <h4 class="footer-col-title">Kho Trung Chuyển</h4>
                    <ul class="footer-col-list">
                        <li><i class="fa-solid fa-warehouse"></i> Kho Tân Bình – TP.HCM</li>
                        <li><i class="fa-solid fa-warehouse"></i> Kho Long Biên – Hà Nội</li>
                        <li><i class="fa-solid fa-warehouse"></i> Kho Hải Châu – Đà Nẵng</li>
                    </ul>
                </div>
            </div>

            <div class="footer-bottom">
                <div class="footer-copy">
                    © 2026 Logistics Express · Hệ thống Quản lý Vận đơn &amp; Vận chuyển Microservices
                </div>
                <div class="footer-session-pill">${sessionHtml}</div>
            </div>
        </div>
    `;
}

document.addEventListener("DOMContentLoaded", renderNavbar);
