// Orders Controller (Create, List, Detail)

let currentOrderPage = 1;
let currentOrderStatus = "all";
let currentOrderQuery = "";
let totalOrderPages = 1;

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Kiểm tra xác thực
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    // 2. Điền thông tin user vào Sidebar
    const user = getUser();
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
            let roleText = "Khách hàng";
            const role = (user.role || "").toLowerCase();
            if (role === "driver") roleText = "Tài xế vận chuyển";
            else if (role === "admin") roleText = "Quản trị viên";
            sidebarRole.textContent = roleText;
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

    // Gắn sự kiện tính lại cước khi thay đổi số lượng hoặc khối lượng
    const inputs = row.querySelectorAll("input");
    inputs.forEach(input => input.addEventListener("input", recalculateFees));

    // Nút xóa dòng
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

    // Cập nhật DOM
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

    // Thu thập danh sách items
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
    const user = getUser();
    const customerId = user ? user.id : 1;

    const payload = {
        customer_id: customerId,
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
    // 1. Tải số liệu thống kê cho các Tab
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
        const res = await orderApi.getOrderStats();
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
        const response = await orderApi.getOrders(currentOrderPage, 10, currentOrderStatus, currentOrderQuery);
        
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
    const weightFormatted = (order.total_weight || 0) + " kg";
    const isCancellable = order.status === "pending" || order.status === "confirmed";

    return `
        <tr>
            <td>
                <a href="/orders/${order.id}" class="order-code-badge" title="Xem chi tiết đơn #${order.order_code}">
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
            <td><strong style="color: var(--primary);">${costFormatted}</strong></td>
            <td><span style="color: #059669; font-weight: 600;">--</span></td>
            <td>
                <span class="status-tag ${statusInfo.className}">
                    ${statusInfo.icon} ${statusInfo.label}
                </span>
            </td>
            <td style="font-size: 12.5px; color: var(--text-muted);">${dateFormatted}</td>
            <td style="text-align: right; white-space: nowrap;">
                <a href="/tracking?code=${order.order_code}" class="btn-page" style="padding: 5px 10px; margin-right: 4px; color: #2563eb;" title="Tra cứu lộ trình">
                    <i class="fa-solid fa-location-crosshairs"></i>
                </a>
                <a href="/orders/${order.id}" class="btn-page" style="padding: 5px 10px; margin-right: 4px;" title="Xem chi tiết">
                    <i class="fa-solid fa-eye"></i>
                </a>
                ${isCancellable ? `
                    <button onclick="handleCancelOrder(${order.id})" class="btn-page" style="padding: 5px 10px; color: #ef4444;" title="Hủy đơn này">
                        <i class="fa-solid fa-ban"></i>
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

async function handleCancelOrder(orderId) {
    if (!confirm(`Bạn có chắc chắn muốn hủy đơn hàng này không?`)) return;

    try {
        const res = await orderApi.cancelOrder(orderId);
        if (res && res.status) {
            showToast("Đã hủy đơn hàng thành công", "success");
            loadOrderStats();
            loadOrders();
        }
    } catch (err) {
        showToast(err.message || "Không thể hủy đơn hàng", "error");
    }
}

/* ════════════════════════════════════════════════════════════════
   C. LOGIC TRANG CHI TIẾT VẬN ĐƠN (ORDER DETAIL)
   ════════════════════════════════════════════════════════════════ */
async function initOrderDetailPage() {
    // Lấy order_id từ URL pathname (/orders/12)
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
            container.innerHTML = `
                <div style="text-align: center; padding: 60px 20px;">
                    <i class="fa-solid fa-triangle-exclamation" style="font-size: 42px; color: #ef4444; margin-bottom: 14px;"></i>
                    <h2>Không tìm thấy đơn hàng #${orderId}</h2>
                    <p style="color: var(--text-muted); margin: 10px 0 20px;">Đơn hàng có thể đã bị xóa hoặc đường dẫn không đúng.</p>
                    <a href="/orders" class="btn-banner-action btn-banner-primary" style="background: var(--primary); color: #ffffff;">
                        Quay lại danh sách
                    </a>
                </div>
            `;
        }
    }
}

function renderOrderDetail(order) {
    const statusInfo = getStatusBadgeInfo(order.status);

    const titleEl = document.getElementById("orderCodeTitle");
    if (titleEl) titleEl.textContent = `#${order.order_code}`;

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

    // Cập nhật Stepper Progress Bar
    updateStepperProgress(order.status);

    // Thông tin bên gửi & bên nhận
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
    setVal("detailTotalCost", `${(order.total_cost || 0).toLocaleString('vi-VN')} đ`);

    // Nút Hủy đơn
    const btnCancel = document.getElementById("btnCancelOrder");
    if (btnCancel) {
        const isCancellable = order.status === "pending" || order.status === "confirmed";
        btnCancel.style.display = isCancellable ? "inline-flex" : "none";
        btnCancel.onclick = () => handleCancelOrder(order.id);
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
                    <td><strong>${item.item_name}</strong></td>
                    <td>${item.quantity}</td>
                    <td>${item.weight} kg</td>
                    <td style="color: var(--text-muted);">${item.description || '--'}</td>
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
                            <p>${h.note || 'Cập nhật trạng thái'}</p>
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
        if (progressBar) progressBar.style.width = "100%";
        if (progressBar) progressBar.style.backgroundColor = "#ef4444";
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
