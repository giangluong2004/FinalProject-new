// Role-Aware Dashboard Controller with Chart.js, Dark Mode & Notification Bell
let statusDonutChartInstance = null;

function escapeDashHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function getDashStatusMeta(status) {
    const st = (status || "").toLowerCase();
    const map = {
        pending: { label: "Chờ xác nhận", className: "status-pending", icon: "fa-clock", iconBg: "icon-orange" },
        confirmed: { label: "Đã duyệt", className: "status-shipping", icon: "fa-check", iconBg: "icon-blue" },
        picking_up: { label: "Đang lấy hàng", className: "status-shipping", icon: "fa-box-open", iconBg: "icon-blue" },
        shipping: { label: "Đang vận chuyển", className: "status-shipping", icon: "fa-truck-fast", iconBg: "icon-blue" },
        delivered: { label: "Đã giao", className: "status-delivered", icon: "fa-circle-check", iconBg: "icon-green" },
        cancelled: { label: "Đã hủy", className: "status-pending", icon: "fa-ban", iconBg: "icon-orange" },
        waiting: { label: "Chờ lấy hàng", className: "status-pending", icon: "fa-clock", iconBg: "icon-orange" },
        in_transit: { label: "Đang trung chuyển", className: "status-shipping", icon: "fa-truck-moving", iconBg: "icon-blue" },
        at_warehouse: { label: "Tại kho trung chuyển", className: "status-shipping", icon: "fa-warehouse", iconBg: "icon-blue" },
        delivering: { label: "Đang phát hàng", className: "status-shipping", icon: "fa-motorcycle", iconBg: "icon-blue" },
        completed: { label: "Hoàn thành", className: "status-delivered", icon: "fa-circle-check", iconBg: "icon-green" },
    };
    return map[st] || { label: status || "Đang xử lý", className: "status-pending", icon: "fa-circle-info", iconBg: "icon-blue" };
}

document.addEventListener("DOMContentLoaded", async () => {
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    initThemeToggle();
    initNotificationBell();

    const cachedUser = getUser();
    if (cachedUser) {
        updateUserUI(cachedUser);
    }

    try {
        const response = await authApi.getMe();
        if (response && response.status && response.data) {
            saveUser(response.data);
            updateUserUI(response.data);
        }
    } catch (err) {
        console.warn("Session check failed or expired:", err);
        if (err.status === 401) {
            showToast("Phiên đăng nhập đã hết hạn. Đang chuyển hướng...", "warning");
            setTimeout(() => logout(), 800);
            return;
        }
    }

    await refreshDashboardData();

    const logoutBtn = document.getElementById("logoutBtnSidebar");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            showToast("Đã đăng xuất tài khoản", "info");
            setTimeout(() => logout(), 400);
        });
    }

    const searchInput = document.getElementById("globalSearchInput");
    if (searchInput) {
        searchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                const query = searchInput.value.trim();
                if (query) {
                    if (query.toUpperCase().startsWith("VD") || query.toUpperCase().startsWith("VC")) {
                        window.location.href = `/tracking?code=${encodeURIComponent(query)}`;
                    } else {
                        window.location.href = `/orders?q=${encodeURIComponent(query)}`;
                    }
                }
            }
        });
    }
});

// ── Dark Mode ──
function initThemeToggle() {
    const btn = document.getElementById("themeToggleBtn");
    const icon = document.getElementById("themeToggleIcon");
    const saved = localStorage.getItem("logistics_theme");

    const applyTheme = (isDark) => {
        document.body.classList.toggle("dark-mode", isDark);
        if (icon) {
            icon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
        }
    };

    applyTheme(saved === "dark");

    if (btn) {
        btn.addEventListener("click", () => {
            const nextDark = !document.body.classList.contains("dark-mode");
            applyTheme(nextDark);
            localStorage.setItem("logistics_theme", nextDark ? "dark" : "light");
        });
    }
}

// ── Notification Bell ──
function initNotificationBell() {
    const bellBtn = document.getElementById("notifBellBtn");
    const dropdown = document.getElementById("notifDropdown");
    if (!bellBtn || !dropdown) return;

    bellBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        dropdown.classList.toggle("open");
    });

    document.addEventListener("click", (e) => {
        if (!dropdown.contains(e.target) && e.target !== bellBtn) {
            dropdown.classList.remove("open");
        }
    });
}

function renderNotifications(items) {
    const badge = document.getElementById("notifBadgeCount");
    const list = document.getElementById("notifList");
    const meta = document.getElementById("notifHeaderMeta");
    if (!list) return;

    if (!items || items.length === 0) {
        if (badge) badge.style.display = "none";
        if (meta) meta.textContent = "0 thông báo";
        list.innerHTML = `<div style="padding: 20px; text-align: center; font-size: 13px; color: var(--text-muted);">Chưa có thông báo mới</div>`;
        return;
    }

    if (badge) {
        badge.textContent = items.length > 9 ? "9+" : String(items.length);
        badge.style.display = "inline-flex";
    }
    if (meta) meta.textContent = `${items.length} mục mới`;

    list.innerHTML = items.map(n => `
        <a href="${escapeDashHtml(n.href || '/orders')}" class="notif-item">
            <div class="notif-item-icon"><i class="fa-solid ${escapeDashHtml(n.icon || 'fa-bell')}"></i></div>
            <div>
                <div class="notif-item-title">${escapeDashHtml(n.title)}</div>
                <div class="notif-item-sub">${escapeDashHtml(n.sub)}</div>
            </div>
        </a>
    `).join("");
}

// ── Sidebar, Banner & Role Presentation ──
function updateUserUI(user) {
    if (!user) return;

    const displayName = user.full_name || user.username || "Bạn";
    const dashDisplayName = document.getElementById("dashDisplayName");
    if (dashDisplayName) dashDisplayName.textContent = displayName;

    const sidebarName = document.getElementById("sidebarUserName");
    if (sidebarName) sidebarName.textContent = displayName;

    const avatar = document.getElementById("sidebarAvatar");
    if (avatar) {
        avatar.textContent = displayName.trim().charAt(0).toUpperCase() || "U";
    }

    const role = (user.role || "customer").toLowerCase();
    const sidebarRole = document.getElementById("sidebarUserRole");
    const dashRoleBadge = document.getElementById("dashRoleBadge");
    const greetingSub = document.getElementById("dashGreetingSub");
    const welcomeActions = document.getElementById("welcomeActions");

    const menuShipping = document.getElementById("menuShippingLink");
    const menuShippingSection = document.getElementById("menuShippingSection");
    const menuUsers = document.getElementById("menuUsersLink");
    const menuCreateOrder = document.getElementById("menuCreateOrderLink");

    if (role === "admin") {
        if (sidebarRole) sidebarRole.textContent = "Quản trị viên";
        if (dashRoleBadge) dashRoleBadge.innerHTML = `<i class="fa-solid fa-shield-halved"></i> <span>Chế độ Quản trị &amp; Điều phối</span>`;
        if (greetingSub) greetingSub.textContent = "Bạn có thể duyệt nhanh đơn hàng chờ xác nhận, phân công tài xế và theo dõi toàn bộ mạng lưới kho bãi.";
        if (welcomeActions) {
            welcomeActions.innerHTML = `
                <a href="/shipping" class="btn-banner-action" style="background: rgba(255,255,255,0.16); color: #ffffff; border: 1px solid rgba(255,255,255,0.3);">
                    <i class="fa-solid fa-route"></i> Điều Phối Chuyến
                </a>
                <a href="/orders/create" class="btn-banner-action btn-banner-primary">
                    <i class="fa-solid fa-plus"></i> Tạo Vận Đơn Mới
                </a>
            `;
        }
        if (menuShipping) menuShipping.style.display = "";
        if (menuShippingSection) menuShippingSection.style.display = "";
        if (menuUsers) menuUsers.style.display = "";
        if (menuCreateOrder) menuCreateOrder.style.display = "";
    } else if (role === "driver") {
        if (sidebarRole) sidebarRole.textContent = "Tài xế vận chuyển";
        if (dashRoleBadge) dashRoleBadge.innerHTML = `<i class="fa-solid fa-truck-fast"></i> <span>Không gian Tài xế</span>`;
        if (greetingSub) greetingSub.textContent = "Theo dõi danh sách chuyến hàng được phân công và cập nhật mốc hành trình giao nhận kịp thời.";
        if (welcomeActions) {
            welcomeActions.innerHTML = `
                <a href="/tracking" class="btn-banner-action" style="background: rgba(255,255,255,0.16); color: #ffffff; border: 1px solid rgba(255,255,255,0.3);">
                    <i class="fa-solid fa-location-crosshairs"></i> Tra Cứu Lộ Trình
                </a>
                <a href="/shipping" class="btn-banner-action btn-banner-primary">
                    <i class="fa-solid fa-truck-ramp-box"></i> Chuyến Của Tôi
                </a>
            `;
        }
        if (menuShipping) menuShipping.style.display = "";
        if (menuShippingSection) menuShippingSection.style.display = "";
        if (menuUsers) menuUsers.style.display = "none";
        if (menuCreateOrder) menuCreateOrder.style.display = "none";
    } else {
        if (sidebarRole) sidebarRole.textContent = "Khách hàng";
        if (dashRoleBadge) dashRoleBadge.innerHTML = `<i class="fa-solid fa-box-open"></i> <span>Không gian Chủ hàng / Khách hàng</span>`;
        if (greetingSub) greetingSub.textContent = "Quản lý các vận đơn của bạn, ước tính cước phí minh bạch và theo dõi hành trình giao hàng theo thời gian thực.";
        if (welcomeActions) {
            welcomeActions.innerHTML = `
                <a href="/tracking" class="btn-banner-action" style="background: rgba(255,255,255,0.16); color: #ffffff; border: 1px solid rgba(255,255,255,0.3);">
                    <i class="fa-solid fa-location-crosshairs"></i> Theo Dõi Đơn
                </a>
                <a href="/orders/create" class="btn-banner-action btn-banner-primary">
                    <i class="fa-solid fa-plus"></i> Tạo Vận Đơn Mới
                </a>
            `;
        }
        if (menuShipping) menuShipping.style.display = "none";
        if (menuShippingSection) menuShippingSection.style.display = "none";
        if (menuUsers) menuUsers.style.display = "none";
        if (menuCreateOrder) menuCreateOrder.style.display = "";
    }
}

// ── Refresh All Dashboard Data Based on Role ──
async function refreshDashboardData() {
    const user = getUser();
    const role = (user && user.role ? user.role : "customer").toLowerCase();

    const adminWidget = document.getElementById("roleWidgetAdmin");
    const driverWidget = document.getElementById("roleWidgetDriver");
    const customerWidget = document.getElementById("roleWidgetCustomer");

    if (adminWidget) adminWidget.style.display = role === "admin" ? "grid" : "none";
    if (driverWidget) driverWidget.style.display = role === "driver" ? "block" : "none";
    if (customerWidget) customerWidget.style.display = role === "customer" ? "block" : "none";

    if (role === "driver") {
        await loadDriverDashboard();
    } else {
        const customerId = role === "customer" && user ? user.id : null;
        await loadOrderStatsAndChart(customerId);
        const recentOrders = await loadRecentOrders(customerId);

        if (role === "admin") {
            await loadAdminWidgets(recentOrders);
        } else {
            loadCustomerWidgets(recentOrders);
        }
    }
}

async function loadOrderStatsAndChart(customerId = null) {
    let realStats = null;
    try {
        if (typeof orderApi !== "undefined") {
            const statsRes = await orderApi.getOrderStats(customerId);
            if (statsRes && statsRes.status && statsRes.data) {
                realStats = statsRes.data;
                updateKPIStats(realStats);
            }
        }
    } catch (e) {
        console.warn("Could not load real KPI stats:", e);
    }
    initCharts(realStats);
}

function updateKPIStats(stats) {
    if (!stats) return;
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setVal("kpiTotalOrders", stats.total_orders || 0);
    setVal("kpiShippingOrders", (stats.shipping || 0) + (stats.picking_up || 0));
    setVal("kpiDeliveredOrders", stats.delivered || 0);
    setVal("kpiPendingOrders", (stats.pending || 0) + (stats.confirmed || 0));
}

async function loadRecentOrders(customerId = null) {
    const tbody = document.getElementById("recentOrdersTbody");
    if (!tbody || typeof orderApi === "undefined") return [];

    try {
        const res = await orderApi.getOrders(1, 5, "", "", customerId);
        if (res && res.status && Array.isArray(res.data)) {
            const orders = res.data;
            renderLiveActivityFeed(orders);

            if (orders.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" style="text-align: center; padding: 28px; color: var(--text-muted);">
                            Chưa có vận đơn nào trong hệ thống. Hãy <a href="/orders/create" style="color: var(--primary); font-weight: 600;">tạo đơn hàng đầu tiên</a>!
                        </td>
                    </tr>
                `;
                return [];
            }

            tbody.innerHTML = orders.map(order => {
                const meta = getDashStatusMeta(order.status);
                return `
                    <tr>
                        <td>
                            <a href="/orders/${order.id}" class="order-code-badge" title="Chi tiết #${escapeDashHtml(order.order_code)}">
                                #${escapeDashHtml(order.order_code)}
                            </a>
                        </td>
                        <td>
                            <strong>${escapeDashHtml(order.receiver_name)}</strong><br>
                            <span style="font-size: 11px; color: var(--text-muted);">${escapeDashHtml(order.receiver_phone)}</span>
                        </td>
                        <td style="max-width: 220px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;" title="${escapeDashHtml(order.pickup_address)} → ${escapeDashHtml(order.delivery_address)}">
                            <span style="font-size: 12px;">${escapeDashHtml(order.delivery_address)}</span>
                        </td>
                        <td>
                            <span class="status-tag ${meta.className}">${escapeDashHtml(meta.label)}</span>
                        </td>
                        <td>
                            <a href="/orders/${order.id}" class="panel-action-btn">Chi tiết</a>
                        </td>
                    </tr>
                `;
            }).join("");

            return orders;
        }
    } catch (err) {
        console.warn("Could not load recent orders:", err);
    }
    return [];
}

function renderLiveActivityFeed(orders) {
    const feedEl = document.getElementById("liveActivityFeed");
    if (!feedEl) return;

    if (!orders || orders.length === 0) {
        feedEl.innerHTML = `<div style="text-align: center; padding: 18px; color: var(--text-muted); font-size: 13px;">Chưa có hoạt động nào được ghi nhận.</div>`;
        return;
    }

    feedEl.innerHTML = orders.slice(0, 4).map(order => {
        const meta = getDashStatusMeta(order.status);
        const timeStr = order.created_at ? new Date(order.created_at).toLocaleString("vi-VN") : "Vừa cập nhật";
        return `
            <div class="activity-item">
                <div class="activity-icon-bullet ${meta.iconBg}">
                    <i class="fa-solid ${meta.icon}"></i>
                </div>
                <div class="activity-content">
                    <h5>Đơn #${escapeDashHtml(order.order_code)} · ${escapeDashHtml(meta.label)}</h5>
                    <p>Giao tới ${escapeDashHtml(order.receiver_name)} (${escapeDashHtml(order.delivery_address)})</p>
                    <div class="activity-time">${escapeDashHtml(timeStr)}</div>
                </div>
            </div>
        `;
    }).join("");
}

// ── Admin Widgets ──
async function loadAdminWidgets(recentOrders) {
    const pendingListEl = document.getElementById("adminPendingOrdersList");
    const notifications = [];

    // 1. Pending orders for quick approval
    try {
        const pendingRes = await orderApi.getOrders(1, 5, "pending");
        const pendingOrders = (pendingRes && pendingRes.data) ? pendingRes.data : [];

        pendingOrders.forEach(o => {
            notifications.push({
                icon: "fa-clock",
                title: `Đơn #${o.order_code} chờ xác nhận`,
                sub: `Người nhận: ${o.receiver_name} · ${(o.total_cost || 0).toLocaleString("vi-VN")}đ`,
                href: `/orders/${o.id}`
            });
        });

        if (pendingListEl) {
            if (pendingOrders.length === 0) {
                pendingListEl.innerHTML = `
                    <div style="text-align: center; padding: 22px; color: var(--text-muted); font-size: 13.5px;">
                        <i class="fa-solid fa-circle-check" style="color: #10b981; font-size: 20px; display: block; margin-bottom: 6px;"></i>
                        Tất cả đơn hàng đã được xác nhận!
                    </div>
                `;
            } else {
                pendingListEl.innerHTML = pendingOrders.map(o => `
                    <div class="quick-confirm-item">
                        <div>
                            <div style="font-weight: 700; font-size: 13.5px;">
                                <a href="/orders/${o.id}" style="color: var(--primary);">#${escapeDashHtml(o.order_code)}</a>
                                · ${escapeDashHtml(o.receiver_name)}
                            </div>
                            <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                                ${escapeDashHtml(o.delivery_address)} · ${(o.total_cost || 0).toLocaleString("vi-VN")}đ
                            </div>
                        </div>
                        <button type="button" class="quick-confirm-btn" onclick="confirmOrderFromDashboard(${o.id})">
                            <i class="fa-solid fa-check"></i> Duyệt đơn
                        </button>
                    </div>
                `).join("");
            }
        }
    } catch (e) {
        console.warn("Load admin pending orders failed:", e);
    }

    // 2. Infrastructure summary from shipping_service
    if (typeof shippingApi !== "undefined") {
        try {
            const [whRes, routeRes, drvRes, unRes] = await Promise.allSettled([
                shippingApi.getWarehouses(),
                shippingApi.getRoutes(),
                shippingApi.getDrivers(),
                shippingApi.getUnassignedOrders()
            ]);

            const setCount = (id, settled) => {
                const el = document.getElementById(id);
                if (!el) return;
                if (settled.status === "fulfilled" && settled.value && Array.isArray(settled.value.data)) {
                    el.textContent = settled.value.data.length;
                } else {
                    el.textContent = "--";
                }
            };

            setCount("adminWarehouseCount", whRes);
            setCount("adminRouteCount", routeRes);
            setCount("adminDriverCount", drvRes);
            setCount("adminUnassignedCount", unRes);

            if (unRes.status === "fulfilled" && unRes.value && Array.isArray(unRes.value.data) && unRes.value.data.length > 0) {
                notifications.unshift({
                    icon: "fa-truck-ramp-box",
                    title: `${unRes.value.data.length} đơn đã duyệt chờ phân chuyến`,
                    sub: "Bấm để vào màn hình Điều phối tài xế",
                    href: "/shipping/assign"
                });
            }
        } catch (e) {
            console.warn("Load admin shipping infra failed:", e);
        }
    }

    if (notifications.length === 0 && recentOrders && recentOrders.length > 0) {
        recentOrders.slice(0, 3).forEach(o => {
            const meta = getDashStatusMeta(o.status);
            notifications.push({
                icon: meta.icon,
                title: `Đơn #${o.order_code} (${meta.label})`,
                sub: `${o.receiver_name} · ${o.delivery_address}`,
                href: `/orders/${o.id}`
            });
        });
    }
    renderNotifications(notifications);
}

async function confirmOrderFromDashboard(orderId) {
    try {
        const res = await orderApi.confirmOrder(orderId);
        if (res && res.status) {
            showToast("Đã duyệt đơn hàng thành công!", "success");
            await refreshDashboardData();
        }
    } catch (err) {
        showToast(err.message || "Không thể duyệt đơn hàng", "error");
    }
}

// ── Driver Dashboard ──
async function loadDriverDashboard() {
    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };
    setText("kpiTitleTotal", "Tổng chuyến được giao");
    setText("kpiTitleShipping", "Đang vận chuyển");
    setText("kpiTitleDelivered", "Đã giao hoàn tất");
    setText("kpiTitlePending", "Chờ lấy hàng");
    setText("kpiSubPending", "cần nhận kiện");

    const listEl = document.getElementById("driverAssignedShipmentsList");
    let shipments = [];

    if (typeof shippingApi !== "undefined") {
        try {
            const res = await shippingApi.getShipments(1, 50);
            if (res && res.status && Array.isArray(res.data)) {
                shipments = res.data;
            }
        } catch (e) {
            console.warn("Load driver shipments failed:", e);
        }
    }

    const waiting = shipments.filter(s => (s.status || "").toLowerCase() === "waiting").length;
    const active = shipments.filter(s => ["in_transit", "at_warehouse", "delivering"].includes((s.status || "").toLowerCase())).length;
    const completed = shipments.filter(s => (s.status || "").toLowerCase() === "completed").length;

    setText("kpiTotalOrders", shipments.length);
    setText("kpiShippingOrders", active);
    setText("kpiDeliveredOrders", completed);
    setText("kpiPendingOrders", waiting);

    initCharts({
        delivered: completed,
        shipping: active,
        picking_up: 0,
        pending: waiting,
        confirmed: 0,
        cancelled: 0
    });

    if (listEl) {
        if (shipments.length === 0) {
            listEl.innerHTML = `<div style="text-align: center; padding: 22px; color: var(--text-muted); font-size: 13.5px;">Hiện tại bạn chưa có chuyến hàng nào được phân công.</div>`;
        } else {
            listEl.innerHTML = shipments.slice(0, 5).map(s => {
                const meta = getDashStatusMeta(s.status);
                const orderInfo = s.order || {};
                const trackCode = orderInfo.order_code || s.shipment_code;
                return `
                    <div class="quick-confirm-item">
                        <div>
                            <div style="font-weight: 700; font-size: 13.5px;">
                                <span style="font-family: monospace; color: var(--primary);">#${escapeDashHtml(s.shipment_code)}</span>
                                · <span class="status-tag ${meta.className}">${escapeDashHtml(meta.label)}</span>
                            </div>
                            <div style="font-size: 12px; color: var(--text-muted); margin-top: 3px;">
                                Giao tới: ${escapeDashHtml(orderInfo.receiver_name || "--")} — ${escapeDashHtml(orderInfo.delivery_address || "--")}
                            </div>
                        </div>
                        <a href="/tracking?code=${encodeURIComponent(trackCode)}" class="panel-action-btn" style="white-space: nowrap;">
                            <i class="fa-solid fa-location-crosshairs"></i> Xem lộ trình
                        </a>
                    </div>
                `;
            }).join("");
        }
    }

    const notifications = shipments.slice(0, 5).map(s => {
        const meta = getDashStatusMeta(s.status);
        const trackCode = (s.order && s.order.order_code) ? s.order.order_code : s.shipment_code;
        return {
            icon: meta.icon,
            title: `Chuyến #${s.shipment_code} (${meta.label})`,
            sub: (s.order && s.order.delivery_address) ? s.order.delivery_address : "Xem chi tiết hành trình",
            href: `/tracking?code=${encodeURIComponent(trackCode)}`
        };
    });
    renderNotifications(notifications);

    await loadRecentOrders(null);
}

// ── Customer Widgets ──
function loadCustomerWidgets(recentOrders) {
    const boxEl = document.getElementById("customerLatestOrderBox");
    const notifications = (recentOrders || []).map(o => {
        const meta = getDashStatusMeta(o.status);
        return {
            icon: meta.icon,
            title: `Đơn #${o.order_code} · ${meta.label}`,
            sub: `Người nhận: ${o.receiver_name} · ${o.delivery_address}`,
            href: `/tracking?code=${encodeURIComponent(o.order_code)}`
        };
    });
    renderNotifications(notifications);

    if (!boxEl) return;

    if (!recentOrders || recentOrders.length === 0) {
        boxEl.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--text-muted); font-size: 13.5px;">
                Bạn chưa có đơn hàng nào. <a href="/orders/create" style="color: var(--primary); font-weight: 700;">Tạo vận đơn đầu tiên ngay →</a>
            </div>
        `;
        return;
    }

    const latest = recentOrders.find(o => !["delivered", "cancelled"].includes((o.status || "").toLowerCase())) || recentOrders[0];
    const meta = getDashStatusMeta(latest.status);

    boxEl.innerHTML = `
        <div class="customer-track-card">
            <div>
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px;">
                    <span class="order-code-badge" style="font-size: 14px;">#${escapeDashHtml(latest.order_code)}</span>
                    <span class="status-tag ${meta.className}">${escapeDashHtml(meta.label)}</span>
                </div>
                <div style="font-size: 13.5px; font-weight: 600; color: var(--text-heading);">
                    Người nhận: ${escapeDashHtml(latest.receiver_name)} (${escapeDashHtml(latest.receiver_phone)})
                </div>
                <div style="font-size: 12.5px; color: var(--text-muted); margin-top: 2px;">
                    Giao tới: ${escapeDashHtml(latest.delivery_address)} · Cước phí: ${(latest.total_cost || 0).toLocaleString("vi-VN")} đ
                </div>
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <a href="/orders/${latest.id}" class="panel-action-btn">Chi tiết đơn</a>
                <a href="/tracking?code=${encodeURIComponent(latest.order_code)}" class="btn-banner-action btn-banner-primary" style="background: var(--primary); color: #ffffff; padding: 9px 16px; font-size: 13px;">
                    <i class="fa-solid fa-map-location-dot"></i> Xem bản đồ lộ trình
                </a>
            </div>
        </div>
    `;
}

// ── Donut Chart ──
function initCharts(stats) {
    const donutCanvas = document.getElementById("statusDonutChart");
    if (!donutCanvas || typeof Chart === "undefined") return;

    if (statusDonutChartInstance) {
        statusDonutChartInstance.destroy();
        statusDonutChartInstance = null;
    }

    const ctxDonut = donutCanvas.getContext("2d");
    const deliveredCount = stats ? (stats.delivered || 0) : 0;
    const shippingCount = stats ? ((stats.shipping || 0) + (stats.picking_up || 0)) : 0;
    const pendingCount = stats ? ((stats.pending || 0) + (stats.confirmed || 0)) : 0;
    const cancelledCount = stats ? (stats.cancelled || 0) : 0;

    statusDonutChartInstance = new Chart(ctxDonut, {
        type: "doughnut",
        data: {
            labels: ["Giao thành công", "Đang vận chuyển", "Chờ xử lý", "Đã hủy"],
            datasets: [{
                data: [deliveredCount, shippingCount, pendingCount, cancelledCount],
                backgroundColor: ["#10b981", "#2563eb", "#f59e0b", "#ef4444"],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        boxWidth: 10,
                        padding: 14,
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 }
                    }
                }
            },
            cutout: "72%"
        }
    });
}
