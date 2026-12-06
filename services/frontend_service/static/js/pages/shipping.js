// Shipping Page Controller
let currentShippingPage = 1;
let currentShippingStatus = "all";
let currentShippingQuery = "";
let totalShippingPages = 1;

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Kiểm tra xác thực
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    // 2. Điền thông tin User vào Sidebar
    const user = typeof getUser === "function" ? getUser() : null;
    if (user) {
        const sidebarName = document.getElementById("sidebarUserName");
        if (sidebarName) sidebarName.textContent = user.full_name || user.username || "Bạn";

        const avatar = document.getElementById("sidebarAvatar");
        if (avatar) {
            const initial = (user.full_name || user.username || "U").trim().charAt(0).toUpperCase();
            avatar.textContent = initial;
        }

        const sidebarRole = document.getElementById("sidebarUserRole");
        if (sidebarRole) {
            let roleText = "Quản trị viên";
            const role = (user.role || "").toLowerCase();
            if (role === "driver") roleText = "Tài xế vận chuyển";
            else if (role === "customer") roleText = "Khách hàng";
            sidebarRole.textContent = roleText;
        }

        const role = (user.role || "").toLowerCase();
        const hideMenuItemByHref = (href, shouldHide) => {
            const link = document.querySelector(`.sidebar-nav a[href="${href}"]`);
            if (link && link.parentElement) {
                link.parentElement.style.display = shouldHide ? "none" : "";
            }
        };
        hideMenuItemByHref("/shipping", role === "customer");
        hideMenuItemByHref("/users", role !== "admin");
        hideMenuItemByHref("/orders/create", role === "driver");

        if (role !== "admin") {
            const btnCreate = document.getElementById("btnOpenCreateShipmentModal");
            const btnEmpty = document.getElementById("btnEmptyCreateShipment");
            if (btnCreate) btnCreate.style.display = "none";
            if (btnEmpty) btnEmpty.style.display = "none";
        }

        if (role === "driver") {
            const pillEl = document.getElementById("shippingBannerPill");
            const titleEl = document.getElementById("shippingBannerTitle");
            const subEl = document.getElementById("shippingBannerSub");
            const driverTrackBtn = document.getElementById("btnShippingDriverTrack");
            if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-truck-fast"></i> <span>Không gian Tài xế vận chuyển</span>`;
            if (titleEl) titleEl.textContent = "Chuyến Hàng Được Phân Công";
            if (subEl) subEl.textContent = "Xem các chuyến hàng giao cho bạn, tra cứu lộ trình và cập nhật trạng thái từng chặng ngay tại chỗ.";
            if (driverTrackBtn) driverTrackBtn.style.display = "inline-flex";
        }
    }

    // Nút đăng xuất sidebar
    const logoutBtn = document.getElementById("logoutBtnSidebar");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            if (typeof showToast === "function") showToast("Đã đăng xuất tài khoản", "info");
            setTimeout(() => logout(), 300);
        });
    }

    // 3. Khởi tạo theo loại trang
    if (document.getElementById("shipmentsTable")) {
        initShippingListPage();
    } else if (document.getElementById("standaloneAssignForm")) {
        initStandaloneAssignPage();
    }
});

/* ════════════════════════════════════════════════════════════════
   A. LOGIC TRANG DANH SÁCH CHUYẾN HÀNG (/shipping)
   ════════════════════════════════════════════════════════════════ */
function initShippingListPage() {
    loadShippingStats();
    loadShipmentsTable();

    // Nút làm mới
    const btnRefresh = document.getElementById("btnRefreshShipments");
    if (btnRefresh) {
        btnRefresh.addEventListener("click", () => {
            loadShippingStats();
            loadShipmentsTable();
            if (typeof showToast === "function") showToast("Đã làm mới danh sách chuyến hàng", "info");
        });
    }

    // Filter Tabs
    const tabButtons = document.querySelectorAll(".filter-tab-btn");
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentShippingStatus = btn.getAttribute("data-status") || "all";
            currentShippingPage = 1;
            loadShipmentsTable();
        });
    });

    // Tìm kiếm với Debounce
    const searchInput = document.getElementById("shipmentSearchInput");
    let searchTimeout = null;
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentShippingQuery = e.target.value.trim();
                currentShippingPage = 1;
                loadShipmentsTable();
            }, 350);
        });
    }

    // Phân trang
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");
    if (btnPrev) {
        btnPrev.addEventListener("click", () => {
            if (currentShippingPage > 1) {
                currentShippingPage--;
                loadShipmentsTable();
            }
        });
    }
    if (btnNext) {
        btnNext.addEventListener("click", () => {
            if (currentShippingPage < totalShippingPages) {
                currentShippingPage++;
                loadShipmentsTable();
            }
        });
    }

    // Mở Modal Điều phối chuyến mới
    const btnOpenModal = document.getElementById("btnOpenCreateShipmentModal");
    const btnEmptyCreate = document.getElementById("btnEmptyCreateShipment");
    if (btnOpenModal) btnOpenModal.addEventListener("click", openCreateShipmentModal);
    if (btnEmptyCreate) btnEmptyCreate.addEventListener("click", openCreateShipmentModal);

    // Đóng Modal Điều phối
    const modalCreate = document.getElementById("modalCreateShipment");
    const btnCloseCreate = document.getElementById("btnCloseCreateModal");
    const btnCancelCreate = document.getElementById("btnCancelCreateModal");
    if (btnCloseCreate) btnCloseCreate.addEventListener("click", () => modalCreate.classList.remove("active"));
    if (btnCancelCreate) btnCancelCreate.addEventListener("click", () => modalCreate.classList.remove("active"));

    // Submit Điều phối chuyến mới
    const formCreate = document.getElementById("formCreateShipment");
    if (formCreate) {
        formCreate.addEventListener("submit", handleCreateShipmentSubmit);
    }

    // Đóng Modal Cập nhật trạng thái
    const modalStatus = document.getElementById("modalUpdateStatus");
    const btnCloseStatus = document.getElementById("btnCloseStatusModal");
    const btnCancelStatus = document.getElementById("btnCancelStatusModal");
    if (btnCloseStatus) btnCloseStatus.addEventListener("click", () => modalStatus.classList.remove("active"));
    if (btnCancelStatus) btnCancelStatus.addEventListener("click", () => modalStatus.classList.remove("active"));

    // Submit Cập nhật trạng thái
    const formStatus = document.getElementById("formUpdateStatus");
    if (formStatus) {
        formStatus.addEventListener("submit", handleUpdateStatusSubmit);
    }
}

// Tải số liệu thống kê
async function loadShippingStats() {
    const user = typeof getUser === "function" ? getUser() : null;
    const role = (user && user.role ? user.role : "").toLowerCase();
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val !== undefined ? val : 0;
    };

    try {
        if (role === "admin") {
            const res = await shippingApi.getShippingStats();
            if (res && res.data) {
                const d = res.data;
                setVal("statTotalShipments", d.total);
                setVal("statWaitingShipments", d.waiting);
                setVal("statInTransitShipments", (d.in_transit || 0) + (d.at_warehouse || 0) + (d.delivering || 0));
                setVal("statCompletedShipments", d.completed);

                setVal("badgeAll", d.total);
                setVal("badgeWaiting", d.waiting);
                setVal("badgeInTransit", d.in_transit);
                setVal("badgeDelivering", d.delivering);
                setVal("badgeCompleted", d.completed);
            }
        } else {
            // Tài xế: thống kê theo chính các chuyến được phân công
            const res = await shippingApi.getShipments(1, 100, "all", "");
            const list = (res && res.data) ? res.data : [];
            const countBy = (st) => list.filter(s => (s.status || "").toLowerCase() === st).length;
            const waiting = countBy("waiting");
            const inTransit = countBy("in_transit");
            const atWarehouse = countBy("at_warehouse");
            const delivering = countBy("delivering");
            const completed = countBy("completed");

            setVal("statTotalShipments", list.length);
            setVal("statWaitingShipments", waiting);
            setVal("statInTransitShipments", inTransit + atWarehouse + delivering);
            setVal("statCompletedShipments", completed);

            setVal("badgeAll", list.length);
            setVal("badgeWaiting", waiting);
            setVal("badgeInTransit", inTransit);
            setVal("badgeDelivering", delivering);
            setVal("badgeCompleted", completed);
        }
    } catch (err) {
        console.error("Lỗi khi tải thống kê shipping:", err);
    }
}

// Tải bảng danh sách chuyến hàng
async function loadShipmentsTable() {
    const tbody = document.getElementById("shipmentsTableBody");
    const emptyState = document.getElementById("emptyShipmentsState");
    const paginationContainer = document.getElementById("paginationContainer");

    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="8" style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 24px; color: var(--primary);"></i>
                <div style="margin-top: 10px;">Đang tải danh sách chuyến hàng...</div>
            </td>
        </tr>
    `;

    try {
        const res = await shippingApi.getShipments(currentShippingPage, 10, currentShippingStatus, currentShippingQuery);
        const shipments = res.data || [];
        const pagination = res.pagination || { total: 0, total_pages: 1 };

        totalShippingPages = pagination.total_pages || 1;

        if (shipments.length === 0) {
            tbody.innerHTML = "";
            if (emptyState) emptyState.style.display = "block";
            if (paginationContainer) paginationContainer.style.display = "none";
            return;
        }

        if (emptyState) emptyState.style.display = "none";
        if (paginationContainer) paginationContainer.style.display = "flex";

        renderShipmentsTableRows(shipments);
        updatePaginationUI(pagination);
    } catch (err) {
        console.error("Lỗi nạp shipments:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 30px; color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 20px;"></i>
                    <div style="margin-top: 8px;">Không thể tải danh sách chuyến hàng: ${err.message}</div>
                </td>
            </tr>
        `;
    }
}

function renderShipmentsTableRows(shipments) {
    const tbody = document.getElementById("shipmentsTableBody");
    if (!tbody) return;

    tbody.innerHTML = shipments.map(s => {
        const order = s.order || {};
        const driver = s.driver || null;
        const route = s.route || null;

        // Trạng thái badge
        const badgeHtml = renderShipmentBadge(s.status);

        // Ngày tạo
        const dateStr = s.created_at ? new Date(s.created_at).toLocaleString("vi-VN", {
            day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
        }) : "--";

        // Tài xế
        const driverHtml = driver ? `
            <div>
                <strong>${driver.full_name}</strong>
                <div style="font-size: 12px; color: var(--text-muted);"><i class="fa-solid fa-phone"></i> ${driver.phone} (${driver.license_plate || "Xe máy"})</div>
            </div>
        ` : `<span style="color: #94a3b8; font-style: italic;">Chưa gán tài xế</span>`;

        // Tuyến đường
        const routeHtml = route ? `
            <div style="font-weight: 600; color: var(--text-heading);">${route.name}</div>
            <div style="font-size: 12px; color: var(--text-muted);">${route.distance ? route.distance + " km" : ""} ${route.estimated_hours ? "• ~" + route.estimated_hours + "h" : ""}</div>
        ` : `<span style="color: #94a3b8; font-style: italic;">Chưa chọn tuyến</span>`;

        // Địa chỉ giao
        const deliveryAddress = order.delivery_address || "--";

        return `
            <tr>
                <td>
                    <span class="order-code-badge" style="font-family: monospace; font-weight: 800;">${s.shipment_code}</span>
                </td>
                <td>
                    <a href="/orders/${order.id || s.order_id}" style="font-weight: 700; color: var(--text-heading); text-decoration: none;">
                        #${order.order_code || "VD" + s.order_id}
                    </a>
                    <div style="font-size: 12px; color: var(--text-muted);">${order.receiver_name || ""}</div>
                </td>
                <td>${driverHtml}</td>
                <td>${routeHtml}</td>
                <td>
                    <div style="max-width: 220px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${deliveryAddress}">
                        ${deliveryAddress}
                    </div>
                </td>
                <td>${badgeHtml}</td>
                <td style="font-size: 12.5px; color: var(--text-muted);">${dateStr}</td>
                <td style="text-align: right; white-space: nowrap;">
                    <!-- Nút Tra cứu lộ trình -->
                    <a href="/tracking?code=${order.order_code || s.shipment_code}" class="btn-action-icon" title="Tra cứu hành trình chi tiết">
                        <i class="fa-solid fa-location-crosshairs"></i>
                    </a>
                    <!-- Nút Cập nhật trạng thái & vị trí -->
                    <button class="btn-action-icon" title="Cập nhật tiến độ & vị trí" onclick="openUpdateStatusModal(${s.id}, '${s.shipment_code}', '${s.status}')">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

function renderShipmentBadge(status) {
    const st = (status || "").toLowerCase();
    switch (st) {
        case "waiting":
            return `<span class="status-tag status-pending"><i class="fa-solid fa-clock"></i> Chờ lấy hàng</span>`;
        case "in_transit":
            return `<span class="status-tag status-confirmed"><i class="fa-solid fa-truck-moving"></i> Đang vận chuyển</span>`;
        case "at_warehouse":
            return `<span class="status-tag status-shipping"><i class="fa-solid fa-warehouse"></i> Tại kho bãi</span>`;
        case "delivering":
            return `<span class="status-tag status-shipping"><i class="fa-solid fa-motorcycle"></i> Đang giao hàng</span>`;
        case "completed":
            return `<span class="status-tag status-delivered"><i class="fa-solid fa-circle-check"></i> Hoàn thành</span>`;
        default:
            return `<span class="status-tag">${status || "Không rõ"}</span>`;
    }
}

function updatePaginationUI(pagination) {
    const info = document.getElementById("paginationInfo");
    const badge = document.getElementById("currentPageBadge");
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");

    if (info) info.textContent = `Hiển thị trang ${pagination.page || 1} / ${pagination.total_pages || 1} (Tổng cộng ${pagination.total || 0} chuyến)`;
    if (badge) badge.textContent = `Trang ${currentShippingPage}`;

    if (btnPrev) btnPrev.disabled = currentShippingPage <= 1;
    if (btnNext) btnNext.disabled = currentShippingPage >= totalShippingPages;
}

// ── Modal Điều phối chuyến mới ──
async function openCreateShipmentModal() {
    const modal = document.getElementById("modalCreateShipment");
    if (!modal) return;
    modal.classList.add("active");

    const selectOrder = document.getElementById("selectOrderToAssign");
    const selectDriver = document.getElementById("selectDriverToAssign");
    const selectRoute = document.getElementById("selectRouteToAssign");

    selectOrder.innerHTML = `<option value="">-- Đang nạp danh sách... --</option>`;

    try {
        // Tải danh sách đơn hàng chờ phân công
        const ordersRes = await shippingApi.getUnassignedOrders();
        const unassigned = ordersRes.data || [];

        if (unassigned.length === 0) {
            selectOrder.innerHTML = `<option value="">(Không có đơn hàng nào đang chờ phân công)</option>`;
        } else {
            selectOrder.innerHTML = `<option value="">-- Chọn đơn hàng (${unassigned.length} đơn chờ) --</option>` +
                unassigned.map(o => `
                    <option value="${o.id}">
                        #${o.order_code} - Người nhận: ${o.receiver_name} (${o.delivery_address})
                    </option>
                `).join("");
        }

        // Tải danh sách tài xế
        const driversRes = await shippingApi.getDrivers();
        const drivers = driversRes.data || [];
        selectDriver.innerHTML = `<option value="">-- Chọn tài xế phụ trách --</option>` +
            drivers.map(d => `
                <option value="${d.id}">
                    ${d.full_name} (${d.phone}) - ${d.vehicle_type || "Xe máy"} ${d.license_plate ? "[" + d.license_plate + "]" : ""}
                </option>
            `).join("");

        // Tải danh sách tuyến đường
        const routesRes = await shippingApi.getRoutes();
        const routes = routesRes.data || [];
        selectRoute.innerHTML = `<option value="">-- Chọn tuyến đường / lộ trình --</option>` +
            routes.map(r => `
                <option value="${r.id}">
                    ${r.name} (${r.distance ? r.distance + " km" : "Chuẩn"})
                </option>
            `).join("");

    } catch (err) {
        console.error("Lỗi nạp dữ liệu modal:", err);
        if (typeof showToast === "function") showToast("Lỗi nạp dữ liệu phân công: " + err.message, "error");
    }
}

async function handleCreateShipmentSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitCreateShipment");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý...`;

    const orderId = document.getElementById("selectOrderToAssign").value;
    const driverId = document.getElementById("selectDriverToAssign").value || null;
    const routeId = document.getElementById("selectRouteToAssign").value || null;
    const initialLocation = document.getElementById("inputInitialLocation").value.trim();
    const note = document.getElementById("inputCreateNote").value.trim();

    try {
        await shippingApi.createShipment({
            order_id: parseInt(orderId),
            driver_id: driverId ? parseInt(driverId) : null,
            route_id: routeId ? parseInt(routeId) : null,
            initial_location: initialLocation || "Điểm tiếp nhận bưu kiện",
            note: note || "Khởi tạo chuyến vận chuyển"
        });

        if (typeof showToast === "function") showToast("Điều phối chuyến hàng thành công!", "success");
        document.getElementById("modalCreateShipment").classList.remove("active");
        document.getElementById("formCreateShipment").reset();

        loadShippingStats();
        loadShipmentsTable();
    } catch (err) {
        console.error("Lỗi tạo shipment:", err);
        if (typeof showToast === "function") showToast(err.message || "Không thể khởi tạo chuyến hàng", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-check"></i> Xác Nhận Điều Phối`;
    }
}

// ── Modal Cập nhật Trạng thái & Vị trí ──
window.openUpdateStatusModal = function(shipmentId, shipmentCode, currentStatus) {
    if (typeof openUpdateShipmentStatusModal === "function") {
        openUpdateShipmentStatusModal(shipmentId, shipmentCode, currentStatus, () => {
            loadShippingStats();
            loadShipmentsTable();
        });
        return;
    }

    const modal = document.getElementById("modalUpdateStatus");
    if (!modal) return;

    document.getElementById("statusModalShipmentId").value = shipmentId;
    document.getElementById("statusModalShipmentCode").textContent = `#${shipmentCode}`;
    const selectStatus = document.getElementById("selectNewStatus");
    if (selectStatus && currentStatus) {
        selectStatus.value = currentStatus.toLowerCase();
    }
    document.getElementById("inputStatusLocation").value = "";
    document.getElementById("inputStatusNote").value = "";

    modal.classList.add("active");
};

async function handleUpdateStatusSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitUpdateStatus");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

    const shipmentId = document.getElementById("statusModalShipmentId").value;
    const newStatus = document.getElementById("selectNewStatus").value;
    const location = document.getElementById("inputStatusLocation").value.trim();
    const note = document.getElementById("inputStatusNote").value.trim();

    try {
        await shippingApi.updateShipmentStatus(shipmentId, {
            status: newStatus,
            location: location,
            note: note
        });

        if (typeof showToast === "function") showToast("Cập nhật trạng thái và vị trí thành công!", "success");
        document.getElementById("modalUpdateStatus").classList.remove("active");

        loadShippingStats();
        loadShipmentsTable();
    } catch (err) {
        console.error("Lỗi cập nhật status:", err);
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi cập nhật trạng thái", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-check"></i> Lưu Cập Nhật`;
    }
}

/* ════════════════════════════════════════════════════════════════
   B. LOGIC TRANG PHÂN CÔNG ĐỘC LẬP (/shipping/assign)
   ════════════════════════════════════════════════════════════════ */
async function initStandaloneAssignPage() {
    const selectOrder = document.getElementById("standaloneOrderSelect");
    const selectDriver = document.getElementById("standaloneDriverSelect");
    const selectRoute = document.getElementById("standaloneRouteSelect");

    try {
        const ordersRes = await shippingApi.getUnassignedOrders();
        const unassigned = ordersRes.data || [];
        selectOrder.innerHTML = unassigned.length > 0 ?
            `<option value="">-- Chọn đơn hàng (${unassigned.length} đơn chờ) --</option>` +
            unassigned.map(o => `<option value="${o.id}">#${o.order_code} - ${o.receiver_name} (${o.delivery_address})</option>`).join("") :
            `<option value="">(Không có đơn hàng chờ)</option>`;

        const driversRes = await shippingApi.getDrivers();
        const drivers = driversRes.data || [];
        selectDriver.innerHTML = `<option value="">-- Chọn tài xế phụ trách --</option>` +
            drivers.map(d => `<option value="${d.id}">${d.full_name} (${d.phone})</option>`).join("");

        const routesRes = await shippingApi.getRoutes();
        const routes = routesRes.data || [];
        selectRoute.innerHTML = `<option value="">-- Chọn tuyến đường / lộ trình --</option>` +
            routes.map(r => `<option value="${r.id}">${r.name}</option>`).join("");
    } catch (err) {
        console.error(err);
    }

    const form = document.getElementById("standaloneAssignForm");
    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const orderId = selectOrder.value;
            const driverId = selectDriver.value || null;
            const routeId = selectRoute.value || null;
            const location = document.getElementById("standaloneLocationInput").value.trim();
            const note = document.getElementById("standaloneNoteInput").value.trim();

            try {
                await shippingApi.createShipment({
                    order_id: parseInt(orderId),
                    driver_id: driverId ? parseInt(driverId) : null,
                    route_id: routeId ? parseInt(routeId) : null,
                    initial_location: location || "Kho xuất phát",
                    note: note || "Phân công vận chuyển"
                });
                if (typeof showToast === "function") showToast("Phân công thành công! Đang chuyển hướng...", "success");
                setTimeout(() => window.location.href = "/shipping", 1000);
            } catch (err) {
                if (typeof showToast === "function") showToast(err.message || "Lỗi phân công", "error");
            }
        });
    }
}
