// Orders Controller (Create, List, Detail)

let currentOrderPage = 1;
let currentOrderStatus = "all";
let currentOrderQuery = "";
let totalOrderPages = 1;

function getCurrentRole() {
    const user = getUser();
    return user && user.role ? String(user.role).toLowerCase() : "";
}

function isAdminUser() {
    return getCurrentRole() === "admin";
}

function getCustomerFilterId() {
    const user = getUser();
    if (!user) return null;
    return getCurrentRole() === "customer" ? user.id : null;
}

function applySidebarUserAndPermissions(user) {
    if (!user) return;

    const sidebarName = document.getElementById("sidebarUserName");
    if (sidebarName) sidebarName.textContent = user.full_name || user.username || "Bạn";

    const avatar = document.getElementById("sidebarAvatar");
    if (avatar) {
        const initial = (user.full_name || user.username || "U").trim().charAt(0).toUpperCase();
        avatar.textContent = initial;
    }

    const role = (user.role || "").toLowerCase();
    const sidebarRole = document.getElementById("sidebarUserRole");
    if (sidebarRole) {
        let roleText = "Khách hàng";
        if (role === "driver") roleText = "Tài xế vận chuyển";
        else if (role === "admin") roleText = "Quản trị viên";
        sidebarRole.textContent = roleText;
    }

    // Ẩn các mục quản trị trên sidebar đối với khách hàng / non-admin
    const hideMenuItemByHref = (href, shouldHide) => {
        const link = document.querySelector(`.sidebar-nav a[href="${href}"]`);
        if (link && link.parentElement) {
            link.parentElement.style.display = shouldHide ? "none" : "";
        }
    };

    const menuShipping = document.getElementById("menuShippingLink");
    const menuShippingSection = document.getElementById("menuShippingSection");
    const menuUsers = document.getElementById("menuUsersLink");

    if (role === "customer") {
        if (menuShipping) menuShipping.style.display = "none";
        if (menuShippingSection) menuShippingSection.style.display = "none";
        hideMenuItemByHref("/shipping", true);
    } else {
        if (menuShipping) menuShipping.style.display = "";
        if (menuShippingSection) menuShippingSection.style.display = "";
        hideMenuItemByHref("/shipping", false);
    }

    if (role !== "admin") {
        if (menuUsers) menuUsers.style.display = "none";
        hideMenuItemByHref("/users", true);
    } else {
        if (menuUsers) menuUsers.style.display = "";
        hideMenuItemByHref("/users", false);
    }

    hideMenuItemByHref("/orders/create", role === "driver");
    if (role === "driver") {
        const createLinks = document.querySelectorAll('a[href="/orders/create"]');
        createLinks.forEach(a => { a.style.display = "none"; });
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Kiểm tra xác thực
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    // 2. Điền thông tin user vào Sidebar từ cache trước
    let user = getUser();
    if (user) {
        applySidebarUserAndPermissions(user);
    }

    // Đồng bộ lại thông tin user mới nhất từ API /me
    if (typeof authApi !== "undefined" && typeof authApi.getMe === "function") {
        try {
            const meRes = await authApi.getMe();
            if (meRes && meRes.status && meRes.data) {
                user = meRes.data;
                saveUser(user);
                applySidebarUserAndPermissions(user);
            }
        } catch (err) {
            if (err.status === 401) {
                if (typeof showToast === "function") {
                    showToast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", "warning");
                }
                setTimeout(() => logout(), 600);
                return;
            }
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

    // 3. Khởi tạo theo từng trang
    if (document.getElementById("createOrderForm")) {
        initCreateOrderPage(user);
    } else if (document.getElementById("ordersTable")) {
        initOrderListPage();
    } else if (document.getElementById("orderCodeTitle")) {
        initOrderDetailPage();
    }
});

/* ════════════════════════════════════════════════════════════════
   A. LOGIC TRANG TẠO VẬN ĐƠN (CREATE ORDER)
   ════════════════════════════════════════════════════════════════ */
function initCreateOrderPage(user) {
    if (user && (user.role || "").toLowerCase() === "driver") {
        if (typeof showToast === "function") showToast("Tài xế không có quyền tạo vận đơn mới", "warning");
        window.location.href = "/dashboard";
        return;
    }

    // Tự động điền thông tin người gửi
    if (user) {
        const senderName = document.getElementById("senderName");
        if (senderName) senderName.value = user.full_name || user.username || "";

        const senderPhone = document.getElementById("senderPhone");
        if (senderPhone) senderPhone.value = user.phone || "";

        const pickupAddress = document.getElementById("pickupAddress");
        if (pickupAddress && user.address) pickupAddress.value = user.address;
    }

    // Thêm mặt hàng mặc định đầu tiên
    addItemRow("Bưu kiện tiêu chuẩn", 1, 0.5, "Hàng hóa thông thường");

    // Sự kiện nút thêm mặt hàng
    const btnAddItem = document.getElementById("btnAddItem");
    if (btnAddItem) {
        btnAddItem.addEventListener("click", () => {
            addItemRow("", 1, 0.5, "");
        });
    }

    // Chọn gói vận chuyển (Tiêu chuẩn / Hỏa tốc)
    const cardStandard = document.getElementById("cardShipStandard");
    const cardExpress = document.getElementById("cardShipExpress");
    const shipTypeHidden = document.getElementById("shippingType");

    if (cardStandard && cardExpress && shipTypeHidden) {
        cardStandard.addEventListener("click", () => {
            cardStandard.classList.add("selected");
            cardExpress.classList.remove("selected");
            shipTypeHidden.value = "standard";
            recalculateFees();
        });

        cardExpress.addEventListener("click", () => {
            cardExpress.classList.add("selected");
            cardStandard.classList.remove("selected");
            shipTypeHidden.value = "express";
            recalculateFees();
        });
    }

    // Sự kiện đổi tiền COD
    const codInput = document.getElementById("codAmount");
    if (codInput) {
        codInput.addEventListener("input", recalculateFees);
    }

    // Xử lý submit form tạo đơn
    const form = document.getElementById("createOrderForm");
    if (form) {
        form.addEventListener("submit", handleCreateOrderSubmit);
    }

    // Tính cước lần đầu
    recalculateFees();
}

function addItemRow(name = "", qty = 1, weight = 0.5, desc = "") {
    const container = document.getElementById("itemsContainer");
    if (!container) return;

    const row = document.createElement("div");
    row.className = "item-entry-row";
    row.innerHTML = `
        <div>
            <input type="text" class="form-control item-name" placeholder="Ví dụ: Giày dép, Đồ điện tử..." value="${name}" required>
        </div>
        <div>
            <input type="number" class="form-control item-qty" min="1" value="${qty}">
        </div>
        <div>
            <input type="number" step="0.1" class="form-control item-weight" min="0.1" value="${weight}">
        </div>
        <div style="display: flex; justify-content: center;">
            <button type="button" class="btn-remove-item" title="Xóa mặt hàng này">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        </div>
    `;

    container.appendChild(row);

    const inputs = row.querySelectorAll("input");
    inputs.forEach(input => input.addEventListener("input", recalculateFees));

    const removeBtn = row.querySelector(".btn-remove-item");
    removeBtn.addEventListener("click", () => {
        if (container.querySelectorAll(".item-entry-row").length <= 1) {
            showToast("Đơn hàng cần có ít nhất một mặt hàng", "warning");
            return;
        }
        row.remove();
        recalculateFees();
    });

    recalculateFees();
}

function recalculateFees() {
    const rows = document.querySelectorAll(".item-entry-row");
    let totalItems = 0;
    let totalWeight = 0.0;

    rows.forEach(row => {
        const qty = parseInt(row.querySelector(".item-qty").value) || 1;
        const weight = parseFloat(row.querySelector(".item-weight").value) || 0.0;
        totalItems += qty;
        totalWeight += weight * qty;
    });

    totalWeight = Math.round(totalWeight * 10) / 10;

    const shipType = document.getElementById("shippingType") ? document.getElementById("shippingType").value : "standard";
    const isExpress = shipType === "express";

    const baseCost = 25000;
    const extraWeight = Math.max(0, totalWeight - 1.0);
    const weightFee = Math.round(extraWeight * 5000);
    let subtotal = baseCost + weightFee;

    let expressFee = 0;
    if (isExpress) {
        expressFee = Math.round(subtotal * 0.5);
        subtotal += expressFee;
    }

    const codInput = document.getElementById("codAmount");
    const codAmount = codInput ? (parseFloat(codInput.value) || 0) : 0;

    const elItemCount = document.getElementById("sumItemCount");
    if (elItemCount) elItemCount.textContent = `${totalItems} món`;

    const elTotalWeight = document.getElementById("sumTotalWeight");
    if (elTotalWeight) elTotalWeight.textContent = `${totalWeight} kg`;

    const elWeightFee = document.getElementById("sumWeightFee");
    if (elWeightFee) elWeightFee.textContent = `${weightFee.toLocaleString('vi-VN')} đ`;

    const elExpressFee = document.getElementById("sumExpressFee");
    if (elExpressFee) elExpressFee.textContent = `${expressFee.toLocaleString('vi-VN')} đ`;

    const elCod = document.getElementById("sumCodAmount");
    if (elCod) elCod.textContent = `${codAmount.toLocaleString('vi-VN')} đ`;

    const elTotalShip = document.getElementById("sumTotalShippingFee");
    if (elTotalShip) elTotalShip.textContent = `${subtotal.toLocaleString('vi-VN')} đ`;

    return { totalItems, totalWeight, subtotal, codAmount, shipType };
}

async function handleCreateOrderSubmit(e) {
    e.preventDefault();

    const user = getUser();
    if (!user || !user.id) {
        showToast("Không xác định được tài khoản. Vui lòng đăng nhập lại.", "error");
        setTimeout(() => logout(), 600);
        return;
    }

    const pickupAddress = document.getElementById("pickupAddress").value.trim();
    const receiverName = document.getElementById("receiverName").value.trim();
    const receiverPhone = document.getElementById("receiverPhone").value.trim();
    const deliveryAddress = document.getElementById("deliveryAddress").value.trim();
    const note = document.getElementById("orderNote").value.trim();

    if (!pickupAddress) {
        showToast("Vui lòng nhập địa chỉ lấy hàng", "error");
        document.getElementById("pickupAddress").focus();
        return;
    }

    if (!receiverName) {
        showToast("Vui lòng nhập họ tên người nhận", "error");
        document.getElementById("receiverName").focus();
        return;
    }

    if (!receiverPhone || (typeof isValidPhone === "function" && !isValidPhone(receiverPhone))) {
        showToast("Số điện thoại người nhận không hợp lệ (cần 10 chữ số)", "error");
        document.getElementById("receiverPhone").focus();
        return;
    }

    if (!deliveryAddress) {
        showToast("Vui lòng nhập địa chỉ giao hàng", "error");
        document.getElementById("deliveryAddress").focus();
        return;
    }

    const rows = document.querySelectorAll(".item-entry-row");
    const items = [];
    rows.forEach(row => {
        const name = row.querySelector(".item-name").value.trim();
        const qty = parseInt(row.querySelector(".item-qty").value) || 1;
        const weight = parseFloat(row.querySelector(".item-weight").value) || 0.1;
        if (name) {
            items.push({
                item_name: name,
                quantity: qty,
                weight: weight,
                description: "Hàng hóa bưu kiện"
            });
        }
    });

    if (items.length === 0) {
        showToast("Vui lòng nhập tên cho ít nhất một mặt hàng", "error");
        return;
    }

    const { subtotal, codAmount, shipType } = recalculateFees();

    const payload = {
        customer_id: user.id,
        pickup_address: pickupAddress,
        delivery_address: deliveryAddress,
        receiver_name: receiverName,
        receiver_phone: receiverPhone,
        shipping_type: shipType,
        cod_amount: codAmount,
        total_cost: subtotal,
        note: note,
        items: items
    };

    const submitBtn = document.getElementById("btnSubmitOrder");
    const btnText = document.getElementById("submitBtnText");
    const btnSpinner = document.getElementById("submitBtnSpinner");

    submitBtn.disabled = true;
    if (btnText) btnText.style.display = "none";
    if (btnSpinner) btnSpinner.style.display = "inline-block";

    try {
        const response = await orderApi.createOrder(payload);
        if (response && response.status) {
            const newOrder = response.data;
            showToast(`Khởi tạo vận đơn #${newOrder.order_code} thành công!`, "success", 2500);

            setTimeout(() => {
                window.location.href = `/orders/${newOrder.id}`;
            }, 800);
        } else {
            throw new Error(response.message || "Tạo đơn hàng không thành công");
        }
    } catch (err) {
        console.error("Order creation failed:", err);
        showToast(err.message || "Lỗi tạo đơn hàng", "error");
        submitBtn.disabled = false;
        if (btnText) btnText.style.display = "inline-block";
        if (btnSpinner) btnSpinner.style.display = "none";
    }
}

/* ════════════════════════════════════════════════════════════════
   B. LOGIC TRANG DANH SÁCH VẬN ĐƠN (ORDER LIST)
   ════════════════════════════════════════════════════════════════ */
function initOrderListPage() {
    const role = getCurrentRole();
    const pillEl = document.getElementById("ordersBannerPill");
    const titleEl = document.getElementById("ordersBannerTitle");
    const subEl = document.getElementById("ordersBannerSub");
    const assignBtn = document.getElementById("btnOrdersAssignModal");
    const createBtn = document.getElementById("btnOrdersCreateModal");

    if (role === "customer") {
        if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-box-open"></i> <span>Không gian Chủ hàng / Khách hàng</span>`;
        if (titleEl) titleEl.textContent = "Đơn Hàng Của Tôi";
        if (subEl) subEl.textContent = "Theo dõi tiến trình xử lý, tra cứu hành trình và tạo vận đơn mới chỉ trong một chạm.";
        if (assignBtn) assignBtn.style.display = "none";
    } else if (role === "driver") {
        if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-truck-fast"></i> <span>Đơn Hàng Phụ Trách</span>`;
        if (titleEl) titleEl.textContent = "Vận Đơn Thuộc Chuyến Của Tôi";
        if (subEl) subEl.textContent = "Theo dõi thông tin người nhận, địa chỉ giao hàng và lộ trình của các đơn bạn đang phụ trách.";
        if (createBtn) createBtn.style.display = "none";
        if (assignBtn) assignBtn.style.display = "none";
    } else {
        if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-shield-halved"></i> <span>Quản trị Vận đơn</span>`;
        if (titleEl) titleEl.textContent = "Quản Lý Toàn Bộ Vận Đơn";
        if (subEl) subEl.textContent = "Theo dõi trạng thái, duyệt đơn chờ xác nhận, điều phối tài xế và đối soát cước phí.";
        if (assignBtn) assignBtn.style.display = "inline-flex";
    }

    // 1. Tải số liệu thống kê cho các Tab (có lọc customerId nếu là khách hàng)
    loadOrderStats();

    // 2. Gắn sự kiện click các Tab lọc trạng thái
    const tabs = document.querySelectorAll(".filter-tab-btn");
    tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            tabs.forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            currentOrderStatus = tab.getAttribute("data-status");
            currentOrderPage = 1;
            loadOrders();
        });
    });

    // 3. Sự kiện tìm kiếm
    const searchInput = document.getElementById("orderSearchInput");
    if (searchInput) {
        const urlParams = new URLSearchParams(window.location.search);
        const qParam = urlParams.get("q");
        if (qParam) {
            currentOrderQuery = qParam.trim();
            searchInput.value = currentOrderQuery;
        }

        searchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                currentOrderQuery = searchInput.value.trim();
                currentOrderPage = 1;
                loadOrders();
            }
        });
    }

    // 4. Sự kiện nút làm mới
    const btnRefresh = document.getElementById("btnRefreshOrders");
    if (btnRefresh) {
        btnRefresh.addEventListener("click", () => {
            loadOrderStats();
            loadOrders();
            showToast("Đã cập nhật dữ liệu mới nhất", "info");
        });
    }

    // 5. Nút phân trang
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");

    if (btnPrev) {
        btnPrev.addEventListener("click", () => {
            if (currentOrderPage > 1) {
                currentOrderPage--;
                loadOrders();
            }
        });
    }

    if (btnNext) {
        btnNext.addEventListener("click", () => {
            if (currentOrderPage < totalOrderPages) {
                currentOrderPage++;
                loadOrders();
            }
        });
    }

    // Tải danh sách đơn ban đầu
    loadOrders();
}

async function loadOrderStats() {
    try {
        const customerId = getCustomerFilterId();
        const res = await orderApi.getOrderStats(customerId);
        if (res && res.status && res.data) {
            const s = res.data;
            const setBadge = (id, count) => {
                const el = document.getElementById(id);
                if (el) el.textContent = count || 0;
            };

            setBadge("badgeAll", s.total_orders);
            setBadge("badgePending", s.pending);
            setBadge("badgePickingUp", s.picking_up);
            setBadge("badgeShipping", s.shipping);
            setBadge("badgeDelivered", s.delivered);
            setBadge("badgeCancelled", s.cancelled);

            setBadge("ordKpiTotal", s.total_orders || 0);
            setBadge("ordKpiShipping", (s.shipping || 0) + (s.picking_up || 0));
            setBadge("ordKpiDelivered", s.delivered || 0);
            setBadge("ordKpiPending", (s.pending || 0) + (s.confirmed || 0));
        }
    } catch (err) {
        console.warn("Could not load order stats:", err);
    }
}

async function loadOrders() {
    const tbody = document.getElementById("ordersTableBody");
    const emptyState = document.getElementById("emptyOrdersState");
    const paginationInfo = document.getElementById("paginationInfo");
    const currentPageBadge = document.getElementById("currentPageBadge");
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");

    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="9" style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 24px; color: var(--primary);"></i>
                <div style="margin-top: 10px;">Đang tải danh sách đơn hàng...</div>
            </td>
        </tr>
    `;

    try {
        const customerId = getCustomerFilterId();
        const response = await orderApi.getOrders(
            currentOrderPage,
            10,
            currentOrderStatus,
            currentOrderQuery,
            customerId
        );

        if (response && response.status) {
            const orders = response.data || [];
            const pagination = response.pagination || { total: orders.length, page: 1, size: 10, total_pages: 1 };
            totalOrderPages = pagination.total_pages || 1;

            if (orders.length === 0) {
                tbody.innerHTML = "";
                if (emptyState) emptyState.style.display = "block";
                if (paginationInfo) paginationInfo.textContent = "Hiển thị 0 đơn hàng";
                if (btnPrev) btnPrev.disabled = true;
                if (btnNext) btnNext.disabled = true;
                return;
            }

            if (emptyState) emptyState.style.display = "none";

            tbody.innerHTML = orders.map(order => renderOrderRow(order)).join("");

            if (paginationInfo) {
                paginationInfo.textContent = `Hiển thị ${orders.length} / ${pagination.total} đơn hàng (Trang ${pagination.page}/${totalOrderPages})`;
            }

            if (currentPageBadge) currentPageBadge.textContent = `Trang ${pagination.page}`;
            if (btnPrev) btnPrev.disabled = pagination.page <= 1;
            if (btnNext) btnNext.disabled = pagination.page >= totalOrderPages;
        }
    } catch (err) {
        console.error("Load orders error:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 30px; color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Lỗi khi tải danh sách đơn hàng: ${err.message}
                </td>
            </tr>
        `;
    }
}

function renderOrderRow(order) {
    const statusInfo = getStatusBadgeInfo(order.status);
    const dateFormatted = order.created_at ? new Date(order.created_at).toLocaleDateString('vi-VN') : "--";
    const costFormatted = (order.total_cost || 0).toLocaleString('vi-VN') + " đ";
    const codFormatted = (order.cod_amount || 0).toLocaleString('vi-VN') + " đ";
    const weightFormatted = (order.total_weight || 0) + " kg";

    const st = (order.status || "").toLowerCase();
    const paySt = (order.payment_status || "unpaid").toLowerCase();
    const role = getCurrentRole();
    const isAdmin = isAdminUser();
    const isCancellable = st === "pending" || st === "confirmed";
    const isConfirmable = isAdmin && st === "pending";
    const isPayable = (isAdmin || role === "customer") && st !== "cancelled" && paySt === "unpaid";
    const payMeta = typeof getPaymentBadgeMeta === "function" ? getPaymentBadgeMeta(paySt) : { label: paySt === "paid" ? "Đã thanh toán" : "Chưa thanh toán", cls: paySt === "paid" ? "status-delivered" : "status-pending" };

    return `
        <tr>
            <td>
                <a href="/orders/${order.id}" class="order-code-badge" onclick="if(typeof openOrderDetailModal==='function'){event.preventDefault();openOrderDetailModal(${order.id});}" title="Xem chi tiết đơn #${order.order_code}">
                    #${order.order_code}
                </a>
            </td>
            <td>
                <strong>${order.receiver_name}</strong><br>
                <span style="font-size: 12px; color: var(--text-muted);"><i class="fa-solid fa-phone" style="font-size: 10px;"></i> ${order.receiver_phone}</span>
            </td>
            <td style="max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${order.pickup_address} → ${order.delivery_address}">
                <div style="font-size: 12px; color: var(--text-muted); text-overflow: ellipsis; overflow: hidden;">Từ: ${order.pickup_address}</div>
                <div style="font-size: 12px; font-weight: 600; text-overflow: ellipsis; overflow: hidden;">Đến: ${order.delivery_address}</div>
            </td>
            <td><strong>${weightFormatted}</strong></td>
            <td>
                <strong style="color: var(--primary);">${costFormatted}</strong>
                <div style="font-size: 11px; color: ${paySt === "paid" || paySt === "settled" ? "#059669" : "#d97706"}; font-weight: 700; margin-top: 2px;">${payMeta.label}</div>
            </td>
            <td><span style="color: #059669; font-weight: 600;">${codFormatted}</span></td>
            <td>
                <span class="status-tag ${statusInfo.className}">
                    ${statusInfo.icon} ${statusInfo.label}
                </span>
            </td>
            <td style="font-size: 12.5px; color: var(--text-muted);">${dateFormatted}</td>
            <td style="text-align: right; white-space: nowrap;">
                ${isPayable ? `
                    <button onclick="if(typeof openOrderPaymentModal==='function'){openOrderPaymentModal(${order.id}, '${order.payment_method === "e_wallet" ? "e_wallet" : "bank_qr"}');}" class="btn-page" style="padding: 5px 10px; margin-right: 4px; color: #059669; font-weight: 700;" title="Thanh toán cước QR / Ví">
                        <i class="fa-solid fa-qrcode"></i>
                    </button>
                ` : ''}
                <a href="/tracking?code=${order.order_code}" class="btn-page" style="padding: 5px 10px; margin-right: 4px; color: #2563eb;" title="Tra cứu lộ trình">
                    <i class="fa-solid fa-location-crosshairs"></i>
                </a>
                <a href="/orders/${order.id}" onclick="if(typeof openOrderDetailModal==='function'){event.preventDefault();openOrderDetailModal(${order.id});}" class="btn-page" style="padding: 5px 10px; margin-right: 4px;" title="Xem chi tiết">
                    <i class="fa-solid fa-eye"></i>
                </a>
                ${isConfirmable ? `
                    <button onclick="handleConfirmOrder(${order.id})" class="btn-page" style="padding: 5px 10px; margin-right: 4px; color: #059669;" title="Duyệt đơn hàng">
                        <i class="fa-solid fa-check"></i>
                    </button>
                ` : ''}
                ${isCancellable ? `
                    <button onclick="handleCancelOrder(${order.id})" class="btn-page" style="padding: 5px 10px; margin-right: 4px; color: #ef4444;" title="Hủy đơn này">
                        <i class="fa-solid fa-ban"></i>
                    </button>
                ` : ''}
                ${isAdmin ? `
                    <button onclick="handleDeleteOrder(${order.id})" class="btn-page" style="padding: 5px 10px; color: #991b1b;" title="Xóa đơn (Admin)">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                ` : ''}
            </td>
        </tr>
    `;
}

function getStatusBadgeInfo(status) {
    const st = (status || "").toLowerCase();
    switch (st) {
        case "pending":
            return { label: "Chờ xác nhận", className: "status-pending", icon: '<i class="fa-solid fa-clock"></i>' };
        case "confirmed":
            return { label: "Đã duyệt", className: "status-shipping", icon: '<i class="fa-solid fa-clipboard-check"></i>' };
        case "picking_up":
            return { label: "Đang lấy hàng", className: "status-shipping", icon: '<i class="fa-solid fa-box-open"></i>' };
        case "shipping":
            return { label: "Đang vận chuyển", className: "status-shipping", icon: '<i class="fa-solid fa-truck-fast"></i>' };
        case "delivered":
            return { label: "Giao thành công", className: "status-delivered", icon: '<i class="fa-solid fa-circle-check"></i>' };
        case "cancelled":
            return { label: "Đã hủy", className: "status-pending", icon: '<i class="fa-solid fa-ban" style="color: #ef4444;"></i>' };
        default:
            return { label: status, className: "status-pending", icon: '<i class="fa-solid fa-circle-info"></i>' };
    }
}

async function handleConfirmOrder(orderId, isDetailPage = false) {
    if (!isAdminUser()) {
        showToast("Chỉ quản trị viên mới có quyền duyệt đơn hàng", "error");
        return;
    }
    if (!confirm("Xác nhận duyệt đơn hàng này?")) return;

    try {
        const res = await orderApi.confirmOrder(orderId);
        if (res && res.status) {
            showToast("Đã duyệt đơn hàng thành công", "success");
            if (isDetailPage) {
                await initOrderDetailPage();
            } else {
                loadOrderStats();
                loadOrders();
            }
        }
    } catch (err) {
        showToast(err.message || "Không thể duyệt đơn hàng", "error");
    }
}

async function handleCancelOrder(orderId, isDetailPage = false) {
    if (!confirm("Bạn có chắc chắn muốn hủy đơn hàng này không?")) return;

    try {
        const res = await orderApi.cancelOrder(orderId);
        if (res && res.status) {
            showToast("Đã hủy đơn hàng thành công", "success");
            if (isDetailPage) {
                await initOrderDetailPage();
            } else {
                loadOrderStats();
                loadOrders();
            }
        }
    } catch (err) {
        showToast(err.message || "Không thể hủy đơn hàng", "error");
    }
}

async function handleDeleteOrder(orderId, isDetailPage = false) {
    if (!isAdminUser()) {
        showToast("Chỉ quản trị viên mới có quyền xóa đơn hàng", "error");
        return;
    }
    if (!confirm("Cảnh báo: Bạn có chắc muốn XÓA VĨNH VIỄN đơn hàng này không?")) return;

    try {
        const res = await orderApi.deleteOrder(orderId);
        if (res && res.status) {
            showToast("Đã xóa đơn hàng thành công", "success");
            if (isDetailPage) {
                setTimeout(() => {
                    window.location.href = "/orders";
                }, 600);
            } else {
                loadOrderStats();
                loadOrders();
            }
        }
    } catch (err) {
        showToast(err.message || "Không thể xóa đơn hàng", "error");
    }
}

/* ════════════════════════════════════════════════════════════════
   C. LOGIC TRANG CHI TIẾT VẬN ĐƠN (ORDER DETAIL)
   ════════════════════════════════════════════════════════════════ */
async function initOrderDetailPage() {
    const segments = window.location.pathname.split("/").filter(Boolean);
    const orderId = segments[segments.length - 1];

    if (!orderId || isNaN(orderId)) {
        showToast("Mã đơn hàng không hợp lệ", "error");
        return;
    }

    try {
        const response = await orderApi.getOrder(orderId);
        if (response && response.status && response.data) {
            renderOrderDetail(response.data);
        } else {
            throw new Error("Không tìm thấy dữ liệu đơn hàng");
        }
    } catch (err) {
        console.error("Load order detail error:", err);
        showToast(err.message || "Lỗi tải chi tiết đơn hàng", "error");
        const container = document.getElementById("detailContentContainer");
        if (container) {
            const isForbidden = err.status === 403;
            container.innerHTML = `
                <div style="text-align: center; padding: 60px 20px;">
                    <i class="fa-solid ${isForbidden ? 'fa-lock' : 'fa-triangle-exclamation'}" style="font-size: 42px; color: #ef4444; margin-bottom: 14px;"></i>
                    <h2>${isForbidden ? 'Bạn không có quyền xem đơn hàng này' : `Không tìm thấy đơn hàng #${orderId}`}</h2>
                    <p style="color: var(--text-muted); margin: 10px 0 20px;">
                        ${isForbidden ? 'Đơn hàng này thuộc về tài khoản khách hàng khác.' : 'Đơn hàng có thể đã bị xóa hoặc đường dẫn không đúng.'}
                    </p>
                    <a href="/orders" class="btn-banner-action btn-banner-primary" style="background: var(--primary); color: #ffffff;">
                        Quay lại danh sách
                    </a>
                </div>
            `;
        }
    }
}

function escapeOrderHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function renderOrderQr(containerId, orderCode, size = 52) {
    const el = document.getElementById(containerId);
    if (!el || !orderCode) return;
    el.innerHTML = "";
    const url = `${window.location.origin}/tracking?code=${encodeURIComponent(orderCode)}`;
    if (typeof QRCode === "function") {
        new QRCode(el, {
            text: url,
            width: size,
            height: size,
            colorDark: "#0f172a",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    } else {
        el.innerHTML = `<span style="font-size: 9px; font-weight: 700;">${escapeOrderHtml(orderCode)}</span>`;
    }
}

function setupWaybillModal(order, statusInfo) {
    const modal = document.getElementById("waybillModal");
    const btnOpen = document.getElementById("btnPreviewWaybill");
    const btnClose = document.getElementById("btnCloseWaybillModal");
    const btnPrint = document.getElementById("btnPrintWaybillNow");

    const setWb = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val || "--";
    };

    setWb("wbOrderCode", order.order_code);
    setWb("wbCreatedAt", order.created_at ? new Date(order.created_at).toLocaleString("vi-VN") : "--");
    setWb("wbPickupAddress", order.pickup_address);
    setWb("wbReceiverName", order.receiver_name);
    setWb("wbReceiverPhone", order.receiver_phone);
    setWb("wbDeliveryAddress", order.delivery_address);
    setWb("wbNote", order.note || "Không có ghi chú");
    setWb("wbWeight", `${order.total_weight || 0} kg`);
    setWb("wbCost", `${(order.total_cost || 0).toLocaleString("vi-VN")} đ`);
    setWb("wbStatus", statusInfo ? statusInfo.label : order.status);

    const wbItemsBody = document.getElementById("wbItemsBody");
    if (wbItemsBody) {
        const items = order.items || [];
        wbItemsBody.innerHTML = items.length > 0
            ? items.map(item => `
                <tr>
                    <td><strong>${escapeOrderHtml(item.item_name)}</strong></td>
                    <td>${item.quantity || 1}</td>
                    <td>${item.weight || 0} kg</td>
                    <td>${escapeOrderHtml(item.description || "--")}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="4" style="text-align: center; color: #64748b;">Không có chi tiết kiện hàng</td></tr>`;
    }

    renderOrderQr("wbQrCode", order.order_code, 74);

    if (btnOpen && modal) {
        btnOpen.onclick = () => modal.classList.add("active");
    }
    if (btnClose && modal) {
        btnClose.onclick = () => modal.classList.remove("active");
    }
    if (modal) {
        modal.onclick = (e) => {
            if (e.target === modal) modal.classList.remove("active");
        };
    }
    if (btnPrint) {
        btnPrint.onclick = () => window.print();
    }
}

function renderOrderDetail(order) {
    const statusInfo = getStatusBadgeInfo(order.status);

    const titleEl = document.getElementById("orderCodeTitle");
    if (titleEl) titleEl.textContent = `#${order.order_code}`;

    const btnCopy = document.getElementById("btnCopyOrderCode");
    if (btnCopy && order.order_code) {
        btnCopy.onclick = () => {
            navigator.clipboard.writeText(order.order_code).then(() => {
                showToast(`Đã sao chép mã đơn: ${order.order_code}`, "success");
            }).catch(() => {
                showToast(`Mã đơn: ${order.order_code}`, "info");
            });
        };
    }

    renderOrderQr("orderDetailQrCode", order.order_code, 52);
    setupWaybillModal(order, statusInfo);

    const btnTrack = document.getElementById("btnTrackThisOrder");
    if (btnTrack && order.order_code) {
        btnTrack.href = `/tracking?code=${encodeURIComponent(order.order_code)}`;
    }

    const badgeHeader = document.getElementById("orderStatusBadgeHeader");
    if (badgeHeader) {
        badgeHeader.className = `status-tag ${statusInfo.className}`;
        badgeHeader.innerHTML = `${statusInfo.icon} ${statusInfo.label}`;
    }

    const createdEl = document.getElementById("orderCreatedAt");
    if (createdEl && order.created_at) {
        createdEl.textContent = new Date(order.created_at).toLocaleString('vi-VN');
    }

    updateStepperProgress(order.status);

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val || "--";
    };

    setVal("detailPickupAddress", order.pickup_address);
    setVal("detailReceiverName", order.receiver_name);
    setVal("detailReceiverPhone", order.receiver_phone);
    setVal("detailDeliveryAddress", order.delivery_address);
    setVal("detailOrderNote", order.note || "(Không có ghi chú)");

    setVal("detailTotalWeight", `${order.total_weight || 0} kg`);
    setVal("detailCodAmount", `${(order.cod_amount || 0).toLocaleString('vi-VN')} đ`);
    setVal("detailTotalCost", `${(order.total_cost || 0).toLocaleString('vi-VN')} đ`);

    const st = (order.status || "").toLowerCase();
    const isAdmin = isAdminUser();

    // Nút Hủy đơn
    const btnCancel = document.getElementById("btnCancelOrder");
    if (btnCancel) {
        const isCancellable = st === "pending" || st === "confirmed";
        btnCancel.style.display = isCancellable ? "inline-flex" : "none";
        btnCancel.onclick = () => handleCancelOrder(order.id, true);

        // Tạo nút Duyệt đơn & Xóa đơn riêng cho Admin
        const actionContainer = btnCancel.parentElement;
        if (actionContainer) {
            let btnConfirm = document.getElementById("btnConfirmOrder");
            if (isAdmin && st === "pending") {
                if (!btnConfirm) {
                    btnConfirm = document.createElement("button");
                    btnConfirm.id = "btnConfirmOrder";
                    btnConfirm.className = "btn-banner-action btn-banner-primary";
                    btnConfirm.style.cssText = "background: #059669; color: #ffffff; padding: 9px 16px;";
                    btnConfirm.innerHTML = `<i class="fa-solid fa-check"></i> Duyệt đơn`;
                    actionContainer.insertBefore(btnConfirm, btnCancel);
                }
                btnConfirm.style.display = "inline-flex";
                btnConfirm.onclick = () => handleConfirmOrder(order.id, true);
            } else if (btnConfirm) {
                btnConfirm.style.display = "none";
            }

            let btnDelete = document.getElementById("btnDeleteOrder");
            if (isAdmin) {
                if (!btnDelete) {
                    btnDelete = document.createElement("button");
                    btnDelete.id = "btnDeleteOrder";
                    btnDelete.className = "btn-page";
                    btnDelete.style.cssText = "padding: 9px 16px; color: #991b1b; border-color: #fecaca;";
                    btnDelete.innerHTML = `<i class="fa-solid fa-trash-can"></i> Xóa đơn`;
                    actionContainer.appendChild(btnDelete);
                }
                btnDelete.style.display = "inline-flex";
                btnDelete.onclick = () => handleDeleteOrder(order.id, true);
            } else if (btnDelete) {
                btnDelete.style.display = "none";
            }
        }
    }

    // Danh sách mặt hàng
    const itemsTbody = document.getElementById("detailItemsTableBody");
    if (itemsTbody) {
        const items = order.items || [];
        if (items.length === 0) {
            itemsTbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Không có chi tiết kiện hàng</td></tr>`;
        } else {
            itemsTbody.innerHTML = items.map(item => `
                <tr>
                    <td><strong>${escapeOrderHtml(item.item_name)}</strong></td>
                    <td>${item.quantity}</td>
                    <td>${item.weight} kg</td>
                    <td style="color: var(--text-muted);">${escapeOrderHtml(item.description || '--')}</td>
                </tr>
            `).join("");
        }
    }

    // Lịch sử hành trình
    const historyFeed = document.getElementById("historyTimelineFeed");
    if (historyFeed) {
        const historyList = order.history || [];
        if (historyList.length === 0) {
            historyFeed.innerHTML = `<div style="color: var(--text-muted); font-size: 13px;">Chưa có lịch sử trạng thái</div>`;
        } else {
            historyFeed.innerHTML = historyList.map(h => {
                const hStatus = getStatusBadgeInfo(h.status);
                const hTime = h.changed_at ? new Date(h.changed_at).toLocaleString('vi-VN') : "--";
                return `
                    <div class="activity-item">
                        <div class="activity-icon-bullet icon-blue">
                            ${hStatus.icon}
                        </div>
                        <div class="activity-content">
                            <h5>${hStatus.label}</h5>
                            <p>${escapeOrderHtml(h.note || 'Cập nhật trạng thái')}</p>
                            <div class="activity-time">${hTime}</div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }
}

function updateStepperProgress(status) {
    const progressBar = document.getElementById("stepperProgressBar");
    const step1 = document.getElementById("step1");
    const step2 = document.getElementById("step2");
    const step3 = document.getElementById("step3");
    const step4 = document.getElementById("step4");

    const resetSteps = () => {
        [step1, step2, step3, step4].forEach(s => {
            if (s) {
                s.classList.remove("completed", "active", "cancelled");
            }
        });
    };

    resetSteps();

    const st = (status || "").toLowerCase();

    if (st === "cancelled") {
        if (progressBar) {
            progressBar.style.width = "100%";
            progressBar.style.backgroundColor = "#ef4444";
        }
        [step1, step2, step3, step4].forEach(s => {
            if (s) s.classList.add("cancelled");
        });
        const s4Label = step4 ? step4.querySelector(".step-label") : null;
        if (s4Label) s4Label.textContent = "Đã hủy đơn";
        return;
    }

    if (progressBar) progressBar.style.backgroundColor = "var(--primary)";

    if (step1) step1.classList.add("completed");

    if (st === "pending") {
        if (progressBar) progressBar.style.width = "15%";
        if (step1) step1.classList.add("active");
    } else if (st === "confirmed" || st === "picking_up") {
        if (progressBar) progressBar.style.width = "40%";
        if (step1) step1.classList.add("completed");
        if (step2) step2.classList.add("active");
    } else if (st === "shipping") {
        if (progressBar) progressBar.style.width = "72%";
        if (step1) step1.classList.add("completed");
        if (step2) step2.classList.add("completed");
        if (step3) step3.classList.add("active");
    } else if (st === "delivered") {
        if (progressBar) progressBar.style.width = "100%";
        if (step1) step1.classList.add("completed");
        if (step2) step2.classList.add("completed");
        if (step3) step3.classList.add("completed");
        if (step4) step4.classList.add("completed", "active");
    }
}