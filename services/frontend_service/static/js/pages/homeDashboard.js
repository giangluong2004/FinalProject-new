// Unified Homepage + Role-Aware Dashboard Workspace Controller
let wsDonutChartInstance = null;

function escapeWsHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function getWsStatusMeta(status) {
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

function applyHomeViewMode() {
    const guestEl = document.getElementById("guestLandingView");
    const wsEl = document.getElementById("authHomeWorkspace");
    const loggedIn = typeof isLoggedIn === "function" && isLoggedIn();

    if (guestEl) guestEl.style.display = loggedIn ? "none" : "block";
    if (wsEl) wsEl.style.display = loggedIn ? "block" : "none";
    return loggedIn;
}

function syncHomeFooter(loggedIn, user) {
    const footerAccountTitle = document.getElementById("footerAccountTitle");
    const footerAccountLinks = document.getElementById("footerAccountLinks");
    const footerSessionStatus = document.getElementById("footerSessionStatus");
    const role = (user && user.role ? user.role : "").toLowerCase();

    if (loggedIn) {
        if (footerAccountTitle) footerAccountTitle.textContent = "Không Gian Làm Việc";
        if (footerAccountLinks) {
            let linksHtml = `
                <li><a href="/"><i class="fa-solid fa-house"></i> Trang chủ tổng quan</a></li>
                <li><a href="/orders"><i class="fa-solid fa-boxes-stacked"></i> Danh sách vận đơn</a></li>
            `;
            if (role === "admin" || role === "driver") {
                linksHtml += `<li><a href="/shipping"><i class="fa-solid fa-route"></i> Quản lý vận chuyển</a></li>`;
            } else {
                linksHtml += `<li><a href="/orders/create" onclick="if(typeof openCreateOrderModal==='function'){event.preventDefault();openCreateOrderModal();}"><i class="fa-solid fa-circle-plus"></i> Tạo vận đơn mới</a></li>`;
            }
            linksHtml += `<li><a href="/profile" onclick="if(typeof openProfileModal==='function'){event.preventDefault();openProfileModal('profile');}"><i class="fa-solid fa-user-gear"></i> Hồ sơ tài khoản</a></li>`;
            footerAccountLinks.innerHTML = linksHtml;
        }
        if (footerSessionStatus && user) {
            const roleMap = { admin: "Quản trị viên", driver: "Tài xế", customer: "Khách hàng" };
            const roleText = roleMap[role] || "Thành viên";
            const nameText = user.full_name || user.username || "Bạn";
            footerSessionStatus.innerHTML = `<i class="fa-solid fa-circle-check"></i><span></span>`;
            footerSessionStatus.querySelector("span").textContent = `Đang đăng nhập: ${nameText} (${roleText})`;
        }
    } else {
        if (footerAccountTitle) footerAccountTitle.textContent = "Truy Cập Nhanh";
        if (footerAccountLinks) {
            footerAccountLinks.innerHTML = `
                <li><a href="/login" onclick="if(typeof openAuthModal==='function'){event.preventDefault();openAuthModal('login');}"><i class="fa-solid fa-right-to-bracket"></i> Đăng nhập</a></li>
                <li><a href="/register" onclick="if(typeof openAuthModal==='function'){event.preventDefault();openAuthModal('register');}"><i class="fa-solid fa-user-plus"></i> Đăng ký tài khoản</a></li>
                <li><a href="/tracking"><i class="fa-solid fa-location-crosshairs"></i> Tra cứu hành trình</a></li>
            `;
        }
        if (footerSessionStatus) {
            footerSessionStatus.innerHTML = `<i class="fa-solid fa-headset"></i><span>Tra cứu vận đơn công khai 24/7</span>`;
        }
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    const loggedIn = applyHomeViewMode();

    const heroActions = document.getElementById("heroActionBtns");
    if (heroActions) {
        const loginLink = heroActions.querySelector('a[href="/login"]');
        const regLink = heroActions.querySelector('a[href="/register"]');
        if (loginLink) {
            loginLink.addEventListener("click", (e) => {
                if (typeof openAuthModal === "function") {
                    e.preventDefault();
                    openAuthModal("login");
                }
            });
        }
        if (regLink) {
            regLink.addEventListener("click", (e) => {
                if (typeof openAuthModal === "function") {
                    e.preventDefault();
                    openAuthModal("register");
                }
            });
        }
    }

    // Xử lý form tra cứu nhanh (cả guest lẫn workspace)
    const bindTrackingForm = (formId, inputId) => {
        const form = document.getElementById(formId);
        const input = document.getElementById(inputId);
        if (form && input) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const code = input.value.trim();
                if (!code) {
                    if (typeof showToast === "function") {
                        showToast("Vui lòng nhập mã vận đơn (VD...) hoặc mã chuyến (VC...)", "warning");
                    }
                    input.focus();
                    return;
                }
                window.location.href = `/tracking?code=${encodeURIComponent(code)}`;
            });
        }
    };
    bindTrackingForm("homeTrackingForm", "homeTrackingInput");
    bindTrackingForm("wsTrackingForm", "wsTrackingInput");

    if (!loggedIn) {
        syncHomeFooter(false, null);
        initGuestFeeCalculator();
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("auth") === "login" && typeof openAuthModal === "function") {
            openAuthModal("login");
            if (window.history && window.history.replaceState) {
                window.history.replaceState({}, document.title, "/");
            }
        }
        return;
    }

    // Đã đăng nhập -> đồng bộ /auth/me và render Dashboard ngay trên Trang chủ
    const cachedUser = typeof getUser === "function" ? getUser() : null;
    syncHomeFooter(true, cachedUser);
    if (cachedUser) {
        updateWsBanner(cachedUser);
    }

    try {
        const meRes = await authApi.getMe();
        if (meRes && meRes.status && meRes.data) {
            saveUser(meRes.data);
            if (typeof renderNavbar === "function") renderNavbar();
            syncHomeFooter(true, meRes.data);
            updateWsBanner(meRes.data);
        }
    } catch (err) {
        if (err && err.status === 401) {
            clearAuth();
            if (typeof renderNavbar === "function") renderNavbar();
            applyHomeViewMode();
            syncHomeFooter(false, null);
            initGuestFeeCalculator();
            return;
        }
    }

    await refreshHomeWorkspaceData();
});

function initGuestFeeCalculator() {
    const weightInput = document.getElementById("calcWeightInput");
    const weightChips = document.querySelectorAll(".weight-chip");
    const serviceBtns = document.querySelectorAll(".service-opt-btn");
    const extraKgEl = document.getElementById("calcExtraKg");
    const extraFeeEl = document.getElementById("calcExtraFee");
    const expressRowEl = document.getElementById("calcExpressRow");
    const expressFeeEl = document.getElementById("calcExpressFee");
    const totalPriceEl = document.getElementById("calcTotalPrice");
    const calcCta = document.getElementById("calcOrderCta");

    if (calcCta) {
        calcCta.href = "/login";
        calcCta.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Đăng nhập để tạo vận đơn`;
        calcCta.onclick = (e) => {
            if (typeof openAuthModal === "function") {
                e.preventDefault();
                openAuthModal("login");
            }
        };
    }

    let currentShippingType = "standard";
    const formatVND = (num) => Math.round(num).toLocaleString("vi-VN") + "đ";

    function recalcShippingFee() {
        const rawWeight = parseFloat(weightInput ? weightInput.value : 2);
        const weight = isNaN(rawWeight) || rawWeight < 0 ? 0 : rawWeight;
        const extraKg = Math.max(0, weight - 1);
        const extraFee = extraKg * 5000;
        const baseSubtotal = 25000 + extraFee;
        const expressFee = currentShippingType === "express" ? baseSubtotal * 0.5 : 0;
        const total = Math.round(baseSubtotal + expressFee);

        if (extraKgEl) extraKgEl.textContent = extraKg.toFixed(1);
        if (extraFeeEl) extraFeeEl.textContent = formatVND(extraFee);
        if (expressRowEl && expressFeeEl) {
            expressRowEl.style.display = currentShippingType === "express" ? "flex" : "none";
            expressFeeEl.textContent = "+" + formatVND(expressFee);
        }
        if (totalPriceEl) totalPriceEl.textContent = formatVND(total);
    }

    if (weightInput) {
        weightInput.addEventListener("input", () => {
            weightChips.forEach(c => c.classList.toggle("active", parseFloat(c.dataset.weight) === parseFloat(weightInput.value)));
            recalcShippingFee();
        });
    }

    weightChips.forEach(chip => {
        chip.addEventListener("click", () => {
            weightChips.forEach(c => c.classList.remove("active"));
            chip.classList.add("active");
            if (weightInput) {
                weightInput.value = chip.dataset.weight;
                recalcShippingFee();
            }
        });
    });

    serviceBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            serviceBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentShippingType = btn.dataset.type || "standard";
            recalcShippingFee();
        });
    });

    recalcShippingFee();
}

function updateWsBanner(user) {
    if (!user) return;
    const role = (user.role || "customer").toLowerCase();
    const displayName = user.full_name || user.username || "Bạn";

    const nameEl = document.getElementById("wsDisplayName");
    if (nameEl) nameEl.textContent = displayName;

    const badgeEl = document.getElementById("wsRoleBadge");
    const subEl = document.getElementById("wsGreetingSub");
    const actionsEl = document.getElementById("wsActions");

    if (role === "admin") {
        if (badgeEl) badgeEl.innerHTML = `<i class="fa-solid fa-shield-halved"></i> <span>Chế độ Quản trị &amp; Điều phối</span>`;
        if (subEl) subEl.textContent = "Quản lý toàn bộ vận đơn, duyệt đơn chờ, điều phối tài xế và theo dõi số liệu hệ thống ngay tại đây.";
        if (actionsEl) {
            actionsEl.innerHTML = `
                <button type="button" class="btn-hero-primary" onclick="if(typeof openCreateOrderModal==='function'){openCreateOrderModal();}else{window.location.href='/orders/create';}"><i class="fa-solid fa-plus"></i> Tạo Vận Đơn Mới</button>
                <button type="button" class="btn-hero-ghost" onclick="if(typeof openAssignShipmentModal==='function'){openAssignShipmentModal();}else{window.location.href='/shipping';}"><i class="fa-solid fa-route"></i> Điều Phối Chuyến</button>
                <a href="/orders" class="btn-hero-ghost"><i class="fa-solid fa-boxes-stacked"></i> Quản Lý Đơn Hàng</a>
            `;
        }
    } else if (role === "driver") {
        if (badgeEl) badgeEl.innerHTML = `<i class="fa-solid fa-truck-fast"></i> <span>Không gian Tài xế</span>`;
        if (subEl) subEl.textContent = "Xem các chuyến hàng được phân công cho bạn, cập nhật vị trí và trạng thái giao hàng nhanh chóng.";
        if (actionsEl) {
            actionsEl.innerHTML = `
                <button type="button" class="btn-hero-primary" id="wsDriverQuickUpdateBtn" onclick="openDriverQuickUpdateFromHome()"><i class="fa-solid fa-pen-to-square"></i> Cập Nhật Tiến Độ</button>
                <a href="/shipping" class="btn-hero-ghost"><i class="fa-solid fa-truck-ramp-box"></i> Chuyến Của Tôi</a>
                <a href="/tracking" class="btn-hero-ghost"><i class="fa-solid fa-location-crosshairs"></i> Tra Cứu Lộ Trình</a>
            `;
        }
    } else {
        if (badgeEl) badgeEl.innerHTML = `<i class="fa-solid fa-box-open"></i> <span>Không gian Chủ hàng / Khách hàng</span>`;
        if (subEl) subEl.textContent = "Theo dõi toàn bộ vận đơn của bạn, kiểm tra tiến trình giao nhận và lên đơn hàng mới chỉ trong vài bước.";
        if (actionsEl) {
            actionsEl.innerHTML = `
                <button type="button" class="btn-hero-primary" onclick="if(typeof openCreateOrderModal==='function'){openCreateOrderModal();}else{window.location.href='/orders/create';}"><i class="fa-solid fa-plus"></i> Tạo Vận Đơn Mới</button>
                <a href="/orders" class="btn-hero-ghost"><i class="fa-solid fa-boxes-stacked"></i> Đơn Hàng Của Tôi</a>
            `;
        }
    }
}

async function refreshHomeWorkspaceData() {
    const user = typeof getUser === "function" ? getUser() : null;
    const role = (user && user.role ? user.role : "customer").toLowerCase();

    const adminWidget = document.getElementById("wsRoleAdmin");
    const driverWidget = document.getElementById("wsRoleDriver");
    const customerWidget = document.getElementById("wsRoleCustomer");

    if (adminWidget) adminWidget.style.display = role === "admin" ? "grid" : "none";
    if (driverWidget) driverWidget.style.display = role === "driver" ? "block" : "none";
    if (customerWidget) customerWidget.style.display = role === "customer" ? "block" : "none";

    if (role === "driver") {
        await loadWsDriverView();
    } else {
        const customerId = role === "customer" && user ? user.id : null;
        await loadWsOrderStatsAndChart(customerId);
        const recentOrders = await loadWsRecentOrders(customerId);
        if (role === "admin") {
            await loadWsAdminWidgets();
        } else {
            loadWsCustomerWidget(recentOrders);
        }
    }
}

async function loadWsOrderStatsAndChart(customerId = null) {
    let stats = null;
    try {
        const res = await orderApi.getOrderStats(customerId);
        if (res && res.status && res.data) {
            stats = res.data;
            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.textContent = val;
            };
            setVal("wsKpiTotal", stats.total_orders || 0);
            setVal("wsKpiShipping", (stats.shipping || 0) + (stats.picking_up || 0));
            setVal("wsKpiDelivered", stats.delivered || 0);
            setVal("wsKpiPending", (stats.pending || 0) + (stats.confirmed || 0));
        }
    } catch (e) {
        console.warn("Load home stats failed:", e);
    }
    renderWsDonutChart(stats);
}

async function loadWsRecentOrders(customerId = null) {
    const tbody = document.getElementById("wsRecentOrdersTbody");
    const feedEl = document.getElementById("wsLiveActivityFeed");
    try {
        const res = await orderApi.getOrders(1, 5, "", "", customerId);
        const orders = (res && res.status && Array.isArray(res.data)) ? res.data : [];

        if (feedEl) {
            feedEl.innerHTML = orders.length === 0
                ? `<div style="text-align:center;padding:16px;color:var(--text-muted);font-size:13px;">Chưa có hoạt động mới.</div>`
                : orders.slice(0, 4).map(o => {
                    const meta = getWsStatusMeta(o.status);
                    const timeStr = o.created_at ? new Date(o.created_at).toLocaleString("vi-VN") : "Vừa cập nhật";
                    return `
                        <div class="activity-item">
                            <div class="activity-icon-bullet ${meta.iconBg}"><i class="fa-solid ${meta.icon}"></i></div>
                            <div class="activity-content">
                                <h5>Đơn #${escapeWsHtml(o.order_code)} · ${escapeWsHtml(meta.label)}</h5>
                                <p>Giao tới ${escapeWsHtml(o.receiver_name)} (${escapeWsHtml(o.delivery_address)})</p>
                                <div class="activity-time">${escapeWsHtml(timeStr)}</div>
                            </div>
                        </div>
                    `;
                }).join("");
        }

        if (tbody) {
            if (orders.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted);">Chưa có vận đơn nào.</td></tr>`;
                return [];
            }
            tbody.innerHTML = orders.map(o => {
                const meta = getWsStatusMeta(o.status);
                const paySt = (o.payment_status || "unpaid").toLowerCase();
                const ost = (o.status || "").toLowerCase();
                const user = typeof getUser === "function" ? getUser() : null;
                const role = (user && user.role ? user.role : "").toLowerCase();
                const canPay = (role === "admin" || role === "customer") && ost !== "cancelled" && paySt === "unpaid" && typeof openOrderPaymentModal === "function";
                const payLabel = paySt === "paid" ? "Đã TT" : paySt === "cod_collected" ? "Đã thu COD" : paySt === "settled" ? "Đã đối soát" : "Chưa TT";
                const payColor = paySt === "paid" || paySt === "settled" ? "#059669" : "#d97706";
                return `
                    <tr>
                        <td><a href="/orders/${o.id}" class="order-code-badge" onclick="if(typeof openOrderDetailModal==='function'){event.preventDefault();openOrderDetailModal(${o.id});}">#${escapeWsHtml(o.order_code)}</a></td>
                        <td><strong>${escapeWsHtml(o.receiver_name)}</strong><br><span style="font-size:11px;color:var(--text-muted);">${escapeWsHtml(o.receiver_phone)}</span></td>
                        <td style="max-width:200px;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;" title="${escapeWsHtml(o.delivery_address)}">${escapeWsHtml(o.delivery_address)}</td>
                        <td>
                            <span class="status-tag ${meta.className}">${escapeWsHtml(meta.label)}</span>
                            <div style="font-size:11px;font-weight:700;color:${payColor};margin-top:3px;">${payLabel}</div>
                        </td>
                        <td style="white-space:nowrap;">
                            ${canPay ? `<button type="button" class="quick-confirm-btn" style="padding:5px 9px;margin-right:4px;" onclick="openOrderPaymentModal(${o.id}, '${o.payment_method === "e_wallet" ? "e_wallet" : "bank_qr"}')"><i class="fa-solid fa-qrcode"></i> TT</button>` : ""}
                            <button type="button" class="panel-action-btn" onclick="if(typeof openOrderDetailModal==='function'){openOrderDetailModal(${o.id});}else{window.location.href='/orders/${o.id}';}">Chi tiết</button>
                        </td>
                    </tr>
                `;
            }).join("");
        }
        return orders;
    } catch (e) {
        console.warn("Load home recent orders failed:", e);
        return [];
    }
}

async function loadWsAdminWidgets() {
    const pendingEl = document.getElementById("wsAdminPendingList");
    try {
        const res = await orderApi.getOrders(1, 5, "pending");
        const pending = (res && res.data) ? res.data : [];
        if (pendingEl) {
            pendingEl.innerHTML = pending.length === 0
                ? `<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:13.5px;"><i class="fa-solid fa-circle-check" style="color:#10b981;font-size:20px;display:block;margin-bottom:6px;"></i>Tất cả đơn hàng đã được xác nhận!</div>`
                : pending.map(o => `
                    <div class="quick-confirm-item">
                        <div>
                            <div style="font-weight:700;font-size:13.5px;"><a href="/orders/${o.id}" style="color:var(--primary);">#${escapeWsHtml(o.order_code)}</a> · ${escapeWsHtml(o.receiver_name)}</div>
                            <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeWsHtml(o.delivery_address)} · ${(o.total_cost || 0).toLocaleString("vi-VN")}đ</div>
                        </div>
                        <button type="button" class="quick-confirm-btn" onclick="wsConfirmOrder(${o.id})"><i class="fa-solid fa-check"></i> Duyệt đơn</button>
                    </div>
                `).join("");
        }
    } catch (e) {
        console.warn(e);
    }

    if (typeof shippingApi !== "undefined") {
        try {
            const [whRes, rtRes, drRes, unRes] = await Promise.allSettled([
                shippingApi.getWarehouses(),
                shippingApi.getRoutes(),
                shippingApi.getDrivers(),
                shippingApi.getUnassignedOrders()
            ]);
            const setVal = (id, s) => {
                const el = document.getElementById(id);
                if (el) el.textContent = (s.status === "fulfilled" && s.value && Array.isArray(s.value.data)) ? s.value.data.length : "--";
            };
            setVal("wsWarehouseCount", whRes);
            setVal("wsRouteCount", rtRes);
            setVal("wsDriverCount", drRes);
            setVal("wsUnassignedCount", unRes);
        } catch (e) {
            console.warn(e);
        }
    }
}

async function wsConfirmOrder(orderId) {
    try {
        const res = await orderApi.confirmOrder(orderId);
        if (res && res.status) {
            showToast("Đã duyệt đơn hàng thành công!", "success");
            await refreshHomeWorkspaceData();
        }
    } catch (err) {
        showToast(err.message || "Không thể duyệt đơn hàng", "error");
    }
}

window._wsDriverShipments = [];

function openDriverQuickUpdateFromHome() {
    const list = window._wsDriverShipments || [];
    const target = list.find(s => (s.status || "").toLowerCase() !== "completed") || list[0];
    if (target && typeof openUpdateShipmentStatusModal === "function") {
        openUpdateShipmentStatusModal(target.id, target.shipment_code, target.status);
    } else {
        window.location.href = "/shipping";
    }
}

async function loadWsDriverView() {
    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setText("wsKpiTitleTotal", "Tổng chuyến được giao");
    setText("wsKpiTitleShipping", "Đang vận chuyển");
    setText("wsKpiTitleDelivered", "Đã giao hoàn tất");
    setText("wsKpiTitlePending", "Chờ lấy hàng");

    let shipments = [];
    try {
        const res = await shippingApi.getShipments(1, 50);
        if (res && res.status && Array.isArray(res.data)) shipments = res.data;
    } catch (e) {
        console.warn(e);
    }
    window._wsDriverShipments = shipments;

    const waiting = shipments.filter(s => (s.status || "").toLowerCase() === "waiting").length;
    const active = shipments.filter(s => ["in_transit", "at_warehouse", "delivering"].includes((s.status || "").toLowerCase())).length;
    const completed = shipments.filter(s => (s.status || "").toLowerCase() === "completed").length;

    setText("wsKpiTotal", shipments.length);
    setText("wsKpiShipping", active);
    setText("wsKpiDelivered", completed);
    setText("wsKpiPending", waiting);

    renderWsDonutChart({ delivered: completed, shipping: active, picking_up: 0, pending: waiting, confirmed: 0, cancelled: 0 });

    const listEl = document.getElementById("wsDriverShipmentsList");
    if (listEl) {
        listEl.innerHTML = shipments.length === 0
            ? `<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:13.5px;">Hiện chưa có chuyến hàng nào được phân công cho bạn.</div>`
            : shipments.slice(0, 5).map(s => {
                const meta = getWsStatusMeta(s.status);
                const ord = s.order || {};
                const trackCode = ord.order_code || s.shipment_code;
                return `
                    <div class="quick-confirm-item">
                        <div>
                            <div style="font-weight:700;font-size:13.5px;"><span style="font-family:monospace;color:var(--primary);">#${escapeWsHtml(s.shipment_code)}</span> · <span class="status-tag ${meta.className}">${escapeWsHtml(meta.label)}</span></div>
                            <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">Giao tới: ${escapeWsHtml(ord.receiver_name || "--")} — ${escapeWsHtml(ord.delivery_address || "--")}</div>
                        </div>
                        <div style="display:flex;gap:8px;flex-wrap:wrap;">
                            <button type="button" class="quick-confirm-btn" onclick="if(typeof openUpdateShipmentStatusModal==='function'){openUpdateShipmentStatusModal(${s.id}, '${escapeWsHtml(s.shipment_code)}', '${escapeWsHtml(s.status)}');}"><i class="fa-solid fa-pen-to-square"></i> Cập nhật</button>
                            <a href="/tracking?code=${encodeURIComponent(trackCode)}" class="panel-action-btn"><i class="fa-solid fa-location-crosshairs"></i> Lộ trình</a>
                        </div>
                    </div>
                `;
            }).join("");
    }

    await loadWsRecentOrders(null);
}

function loadWsCustomerWidget(recentOrders) {
    const boxEl = document.getElementById("wsCustomerLatestBox");
    if (!boxEl) return;
    if (!recentOrders || recentOrders.length === 0) {
        boxEl.innerHTML = `<div style="text-align:center;padding:18px;color:var(--text-muted);font-size:13.5px;">Bạn chưa có đơn hàng nào. <a href="/orders/create" style="color:var(--primary);font-weight:700;">Tạo vận đơn đầu tiên →</a></div>`;
        return;
    }
    const latest = recentOrders.find(o => !["delivered", "cancelled"].includes((o.status || "").toLowerCase())) || recentOrders[0];
    const meta = getWsStatusMeta(latest.status);
    boxEl.innerHTML = `
        <div class="customer-track-card">
            <div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                    <span class="order-code-badge" style="font-size:14px;">#${escapeWsHtml(latest.order_code)}</span>
                    <span class="status-tag ${meta.className}">${escapeWsHtml(meta.label)}</span>
                </div>
                <div style="font-size:13.5px;font-weight:600;color:var(--text-heading);">Người nhận: ${escapeWsHtml(latest.receiver_name)} (${escapeWsHtml(latest.receiver_phone)})</div>
                <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">Giao tới: ${escapeWsHtml(latest.delivery_address)} · Cước phí: ${(latest.total_cost || 0).toLocaleString("vi-VN")} đ</div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="panel-action-btn" onclick="if(typeof openOrderDetailModal==='function'){openOrderDetailModal(${latest.id});}else{window.location.href='/orders/${latest.id}';}">Chi tiết đơn</button>
                <a href="/tracking?code=${encodeURIComponent(latest.order_code)}" class="btn-banner-action btn-banner-primary" style="background:var(--primary);color:#ffffff;padding:9px 16px;font-size:13px;"><i class="fa-solid fa-map-location-dot"></i> Xem bản đồ lộ trình</a>
            </div>
        </div>
    `;
}

function renderWsDonutChart(stats) {
    const canvas = document.getElementById("wsStatusDonutChart");
    if (!canvas || typeof Chart === "undefined") return;
    if (wsDonutChartInstance) {
        wsDonutChartInstance.destroy();
        wsDonutChartInstance = null;
    }
    const delivered = stats ? (stats.delivered || 0) : 0;
    const shipping = stats ? ((stats.shipping || 0) + (stats.picking_up || 0)) : 0;
    const pending = stats ? ((stats.pending || 0) + (stats.confirmed || 0)) : 0;
    const cancelled = stats ? (stats.cancelled || 0) : 0;

    wsDonutChartInstance = new Chart(canvas.getContext("2d"), {
        type: "doughnut",
        data: {
            labels: ["Giao thành công", "Đang vận chuyển", "Chờ xử lý", "Đã hủy"],
            datasets: [{
                data: [delivered, shipping, pending, cancelled],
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
                    labels: { boxWidth: 10, padding: 14, font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 } }
                }
            },
            cutout: "72%"
        }
    });
}
