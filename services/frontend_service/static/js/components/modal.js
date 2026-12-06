// Reusable Glassmorphic Floating Form Modals
// Cho phép thao tác Tạo đơn, Điều phối, Đăng nhập/Đăng ký, Hồ sơ, Chi tiết đơn ngay tại chỗ không cần chuyển trang.

(function () {
    function escapeHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function formatVnd(num) {
        return Math.round(Number(num) || 0).toLocaleString("vi-VN") + " đ";
    }

    function notify(msg, type = "info") {
        if (typeof showToast === "function") {
            showToast(msg, type);
        }
    }

    function closeGlassModal(modalId) {
        const el = document.getElementById(modalId);
        if (!el) return;
        el.classList.remove("active");
        setTimeout(() => {
            if (el.parentNode) el.parentNode.removeChild(el);
        }, 120);
    }

    function openGlassModal({ id, title, subtitle = "", iconHtml = "", size = "", bodyHtml = "", footerHtml = "", onMount = null }) {
        const existing = document.getElementById(id);
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

        const overlay = document.createElement("div");
        overlay.id = id;
        overlay.className = "glass-modal-overlay active";
        overlay.innerHTML = `
            <div class="glass-modal-box ${size ? "glass-modal-" + size : ""}" role="dialog" aria-modal="true">
                <div class="glass-modal-header">
                    <div>
                        <h3 class="glass-modal-title">${iconHtml}<span>${title}</span></h3>
                        ${subtitle ? `<div class="glass-modal-subtitle">${subtitle}</div>` : ""}
                    </div>
                    <button type="button" class="glass-modal-close" data-close-modal="${id}" aria-label="Đóng">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="glass-modal-body">${bodyHtml}</div>
                ${footerHtml ? `<div class="glass-modal-footer">${footerHtml}</div>` : ""}
            </div>
        `;

        document.body.appendChild(overlay);

        overlay.addEventListener("click", (e) => {
            if (e.target === overlay || e.target.closest(`[data-close-modal="${id}"]`)) {
                closeGlassModal(id);
            }
        });

        const escHandler = (e) => {
            if (e.key === "Escape") {
                document.removeEventListener("keydown", escHandler);
                closeGlassModal(id);
            }
        };
        document.addEventListener("keydown", escHandler);

        if (typeof onMount === "function") {
            onMount(overlay, () => closeGlassModal(id));
        }
    }

    function refreshAfterDataChange(customCallback) {
        if (typeof customCallback === "function") {
            customCallback();
        }
        if (typeof refreshHomeWorkspaceData === "function") {
            refreshHomeWorkspaceData();
        }
        if (typeof loadOrders === "function" && typeof loadOrderStats === "function") {
            loadOrderStats();
            loadOrders();
        }
        if (typeof loadShippingStats === "function" && typeof loadShipmentsTable === "function") {
            loadShippingStats();
            loadShipmentsTable();
        }
        if (typeof loadPaymentStats === "function" && typeof loadPaymentsTable === "function") {
            loadPaymentStats();
            loadPaymentsTable();
        }
    }

    function getStatusBadgeMeta(status) {
        const st = (status || "").toLowerCase();
        const map = {
            pending: { label: "Chờ xác nhận", cls: "status-pending" },
            confirmed: { label: "Đã duyệt", cls: "status-shipping" },
            picking_up: { label: "Đang lấy hàng", cls: "status-shipping" },
            shipping: { label: "Đang vận chuyển", cls: "status-shipping" },
            delivered: { label: "Đã giao", cls: "status-delivered" },
            cancelled: { label: "Đã hủy", cls: "status-pending" },
            waiting: { label: "Chờ lấy hàng", cls: "status-pending" },
            in_transit: { label: "Đang trung chuyển", cls: "status-shipping" },
            at_warehouse: { label: "Tại kho", cls: "status-shipping" },
            delivering: { label: "Đang phát hàng", cls: "status-shipping" },
            completed: { label: "Hoàn thành", cls: "status-delivered" }
        };
        return map[st] || { label: status || "Đang xử lý", cls: "status-pending" };
    }

    window.getPaymentBadgeMeta = function (payStatus) {
        const st = (payStatus || "unpaid").toLowerCase();
        const map = {
            unpaid: { label: "Chờ thanh toán", cls: "status-pending" },
            paid: { label: "Đã thanh toán cước", cls: "status-shipping" },
            cod_collected: { label: "Đã thu hộ COD", cls: "status-shipping" },
            settled: { label: "Đã đối soát hoàn", cls: "status-delivered" },
            refunded: { label: "Đã hoàn tiền", cls: "status-pending" },
        };
        return map[st] || { label: payStatus || "Chờ thanh toán", cls: "status-pending" };
    };

    /* ────────────────────────────────────────────────────────────────
       1. MODAL ĐĂNG NHẬP / ĐĂNG KÝ (AUTH MODAL)
       ──────────────────────────────────────────────────────────────── */
    window.openAuthModal = function (initialTab = "login") {
        if (typeof isLoggedIn === "function" && isLoggedIn()) {
            notify("Bạn đang đăng nhập sẵn trong hệ thống.", "info");
            return;
        }

        const modalId = "glassAuthModal";
        openGlassModal({
            id: modalId,
            title: initialTab === "register" ? "Tạo Tài Khoản Mới" : "Đăng Nhập Hệ Thống",
            subtitle: "Thao tác trực tiếp ngay tại trang chủ Logistics Express",
            iconHtml: `<i class="fa-solid fa-right-to-bracket" style="color: var(--primary);"></i>`,
            size: "sm",
            bodyHtml: `
                <div class="glass-tabs-bar">
                    <button type="button" class="glass-tab-btn ${initialTab !== "register" ? "active" : ""}" data-auth-tab="login">
                        <i class="fa-solid fa-right-to-bracket"></i> Đăng nhập
                    </button>
                    <button type="button" class="glass-tab-btn ${initialTab === "register" ? "active" : ""}" data-auth-tab="register">
                        <i class="fa-solid fa-user-plus"></i> Đăng ký
                    </button>
                </div>

                <div id="glassAuthAlert" class="glass-alert"></div>

                <form id="glassLoginForm" style="display: ${initialTab !== "register" ? "block" : "none"};">
                    <div class="glass-section-card">
                        <div class="form-group">
                            <label class="form-label">Tên đăng nhập hoặc Email <span class="required">*</span></label>
                            <input type="text" id="glassLoginUsername" class="form-control" placeholder="Ví dụ: giang_admin hoặc email..." required autocomplete="username">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Mật khẩu <span class="required">*</span></label>
                            <input type="password" id="glassLoginPassword" class="form-control" placeholder="Nhập mật khẩu" required autocomplete="current-password">
                        </div>
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;">
                        <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                        <button type="submit" id="glassLoginSubmit" class="glass-btn-submit">
                            <i class="fa-solid fa-right-to-bracket"></i> Đăng nhập ngay
                        </button>
                    </div>
                </form>

                <form id="glassRegisterForm" style="display: ${initialTab === "register" ? "block" : "none"};">
                    <div class="glass-section-card">
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Họ và tên <span class="required">*</span></label>
                                <input type="text" id="glassRegFullName" class="form-control" placeholder="Nguyễn Văn A" required>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Tên đăng nhập <span class="required">*</span></label>
                                <input type="text" id="glassRegUsername" class="form-control" placeholder="nguyenvana" required>
                            </div>
                        </div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Email <span class="required">*</span></label>
                                <input type="email" id="glassRegEmail" class="form-control" placeholder="email@example.com" required>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Số điện thoại <span class="required">*</span></label>
                                <input type="tel" id="glassRegPhone" class="form-control" placeholder="09xxxxxxxx" required>
                            </div>
                        </div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Vai trò</label>
                                <select id="glassRegRole" class="form-control">
                                    <option value="customer">Chủ hàng / Khách hàng</option>
                                    <option value="driver">Tài xế giao nhận</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Địa chỉ mặc định</label>
                                <input type="text" id="glassRegAddress" class="form-control" placeholder="Số nhà, quận, thành phố...">
                            </div>
                        </div>
                        <div class="glass-form-grid-2" style="margin-bottom: 0;">
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Mật khẩu <span class="required">*</span></label>
                                <input type="password" id="glassRegPassword" class="form-control" placeholder="Tối thiểu 6 ký tự" required minlength="6">
                            </div>
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Xác nhận mật khẩu <span class="required">*</span></label>
                                <input type="password" id="glassRegConfirm" class="form-control" placeholder="Nhập lại mật khẩu" required minlength="6">
                            </div>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;">
                        <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                        <button type="submit" id="glassRegSubmit" class="glass-btn-submit">
                            <i class="fa-solid fa-user-plus"></i> Tạo tài khoản
                        </button>
                    </div>
                </form>
            `,
            onMount: (root, closeModal) => {
                const alertEl = root.querySelector("#glassAuthAlert");
                const loginForm = root.querySelector("#glassLoginForm");
                const regForm = root.querySelector("#glassRegisterForm");
                const titleSpan = root.querySelector(".glass-modal-title span");

                const showModalAlert = (msg, kind = "error") => {
                    alertEl.className = `glass-alert ${kind}`;
                    alertEl.textContent = msg;
                };
                const clearModalAlert = () => {
                    alertEl.className = "glass-alert";
                    alertEl.textContent = "";
                };

                root.querySelectorAll("[data-auth-tab]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        clearModalAlert();
                        const tab = btn.dataset.authTab;
                        root.querySelectorAll("[data-auth-tab]").forEach(b => b.classList.toggle("active", b === btn));
                        loginForm.style.display = tab === "login" ? "block" : "none";
                        regForm.style.display = tab === "register" ? "block" : "none";
                        if (titleSpan) titleSpan.textContent = tab === "register" ? "Tạo Tài Khoản Mới" : "Đăng Nhập Hệ Thống";
                    });
                });

                loginForm.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    clearModalAlert();
                    const username = root.querySelector("#glassLoginUsername").value.trim();
                    const password = root.querySelector("#glassLoginPassword").value;
                    if (!username || !password) {
                        showModalAlert("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu");
                        return;
                    }
                    const btn = root.querySelector("#glassLoginSubmit");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang đăng nhập...`;
                    try {
                        const res = await authApi.login(username, password);
                        if (res && res.access_token) {
                            saveAuth(res.access_token, res.user);
                            closeModal();
                            notify("Đăng nhập thành công!", "success");
                            if (typeof renderNavbar === "function") renderNavbar();
                            if (typeof applyHomeViewMode === "function") {
                                applyHomeViewMode();
                                if (typeof syncHomeFooter === "function") syncHomeFooter(true, res.user);
                                if (typeof updateWsBanner === "function") updateWsBanner(res.user);
                                if (typeof refreshHomeWorkspaceData === "function") refreshHomeWorkspaceData();
                            } else {
                                window.location.href = "/";
                            }
                        } else {
                            throw new Error("Không nhận được token xác thực");
                        }
                    } catch (err) {
                        showModalAlert(err.message || "Tài khoản hoặc mật khẩu không chính xác");
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Đăng nhập ngay`;
                    }
                });

                regForm.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    clearModalAlert();
                    const full_name = root.querySelector("#glassRegFullName").value.trim();
                    const username = root.querySelector("#glassRegUsername").value.trim();
                    const email = root.querySelector("#glassRegEmail").value.trim().toLowerCase();
                    const phone = root.querySelector("#glassRegPhone").value.trim();
                    const role = root.querySelector("#glassRegRole").value;
                    const address = root.querySelector("#glassRegAddress").value.trim();
                    const password = root.querySelector("#glassRegPassword").value;
                    const confirm = root.querySelector("#glassRegConfirm").value;

                    if (!full_name || username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
                        showModalAlert("Họ tên hoặc tên đăng nhập không hợp lệ (ít nhất 3 ký tự chữ/số/_)");
                        return;
                    }
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                        showModalAlert("Email không đúng định dạng");
                        return;
                    }
                    if (!/^(0[3|5|7|8|9])\d{8}$/.test(phone)) {
                        showModalAlert("Số điện thoại cần đủ 10 số hợp lệ tại Việt Nam");
                        return;
                    }
                    if (password.length < 6 || password !== confirm) {
                        showModalAlert("Mật khẩu phải từ 6 ký tự và trùng khớp với ô xác nhận");
                        return;
                    }

                    const btn = root.querySelector("#glassRegSubmit");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang tạo tài khoản...`;
                    try {
                        await authApi.register({ username, email, password, full_name, phone, role, address });
                        showModalAlert("Đăng ký thành công! Vui lòng đăng nhập ngay bên tab Đăng nhập.", "success");
                        notify("Tạo tài khoản thành công!", "success");
                        root.querySelector('[data-auth-tab="login"]').click();
                        root.querySelector("#glassLoginUsername").value = username;
                        root.querySelector("#glassLoginPassword").focus();
                    } catch (err) {
                        showModalAlert(err.message || "Đăng ký không thành công");
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-user-plus"></i> Tạo tài khoản`;
                    }
                });
            }
        });
    };

    /* ────────────────────────────────────────────────────────────────
       2. MODAL TẠO VẬN ĐƠN MỚI (CREATE ORDER MODAL)
       ──────────────────────────────────────────────────────────────── */
    window.openCreateOrderModal = function (options = {}) {
        if (typeof isLoggedIn === "function" && !isLoggedIn()) {
            openAuthModal("login");
            return;
        }
        const user = typeof getUser === "function" ? getUser() : null;
        if (user && (user.role || "").toLowerCase() === "driver") {
            notify("Tài xế không có quyền tạo vận đơn mới", "warning");
            return;
        }
        if (typeof orderApi === "undefined") {
            window.location.href = "/orders/create";
            return;
        }

        const modalId = "glassCreateOrderModal";
        openGlassModal({
            id: modalId,
            title: "Tạo Vận Đơn Mới",
            subtitle: "Điền thông tin giao nhận ngay trên màn hình hiện tại",
            iconHtml: `<i class="fa-solid fa-box-open" style="color: var(--primary);"></i>`,
            size: "lg",
            bodyHtml: `
                <div id="glassCreateOrderAlert" class="glass-alert"></div>
                <form id="glassCreateOrderForm" novalidate>
                    <div class="glass-section-card">
                        <div class="glass-section-title"><i class="fa-solid fa-location-dot" style="color: #2563eb;"></i> 1. Điểm Lấy Hàng (Người gửi)</div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Họ tên người gửi</label>
                                <input type="text" id="glassCoSenderName" class="form-control" readonly value="${escapeHtml(user ? (user.full_name || user.username) : "")}">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Số điện thoại gửi</label>
                                <input type="text" id="glassCoSenderPhone" class="form-control" readonly value="${escapeHtml(user ? (user.phone || "") : "")}">
                            </div>
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Địa chỉ lấy hàng chi tiết <span class="required">*</span></label>
                            <input type="text" id="glassCoPickupAddr" class="form-control" required value="${escapeHtml(user ? (user.address || "") : "")}" placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP...">
                        </div>
                    </div>

                    <div class="glass-section-card">
                        <div class="glass-section-title"><i class="fa-solid fa-map-pin" style="color: #059669;"></i> 2. Điểm Giao Hàng (Người nhận)</div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Họ tên người nhận <span class="required">*</span></label>
                                <input type="text" id="glassCoReceiverName" class="form-control" required placeholder="Ví dụ: Trần Văn Nam">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Số điện thoại nhận <span class="required">*</span></label>
                                <input type="tel" id="glassCoReceiverPhone" class="form-control" required placeholder="Ví dụ: 0912345678">
                            </div>
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Địa chỉ giao hàng chi tiết <span class="required">*</span></label>
                            <input type="text" id="glassCoDeliveryAddr" class="form-control" required placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP...">
                        </div>
                    </div>

                    <div class="glass-section-card">
                        <div class="glass-section-title"><i class="fa-solid fa-boxes-packing" style="color: #ea580c;"></i> 3. Dịch Vụ &amp; Kiện Hàng</div>
                        <div class="glass-service-grid">
                            <button type="button" class="glass-service-pill selected" data-ship-type="standard">
                                <div style="font-weight: 800; font-size: 13.5px; color: #0f172a;">🚚 Giao Tiêu Chuẩn</div>
                                <div style="font-size: 12px; color: #2563eb; font-weight: 700;">25.000 đ (1kg đầu)</div>
                            </button>
                            <button type="button" class="glass-service-pill" data-ship-type="express">
                                <div style="font-weight: 800; font-size: 13.5px; color: #0f172a;">⚡ Giao Hỏa Tốc</div>
                                <div style="font-size: 12px; color: #d97706; font-weight: 700;">37.500 đ (Hệ số ×1.5)</div>
                            </button>
                        </div>
                        <input type="hidden" id="glassCoShipType" value="standard">

                        <div style="display: grid; grid-template-columns: 1.9fr 0.7fr 0.9fr 36px; gap: 8px; font-size: 11.5px; font-weight: 700; color: #475569; margin-bottom: 6px;">
                            <div>Tên mặt hàng *</div>
                            <div>Số lượng</div>
                            <div>KL (kg)</div>
                            <div style="text-align:center;">Xóa</div>
                        </div>
                        <div id="glassCoItemsWrap"></div>
                        <button type="button" id="glassCoAddItemBtn" class="glass-btn-ghost" style="width: 100%; justify-content: center; margin: 6px 0 12px; border-style: dashed;">
                            <i class="fa-solid fa-plus"></i> Thêm mặt hàng
                        </button>

                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Tiền thu hộ COD (VNĐ)</label>
                                <input type="number" id="glassCoCod" class="form-control" min="0" value="0">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Bên trả cước vận chuyển</label>
                                <select id="glassCoPayer" class="form-control">
                                    <option value="sender">Người gửi trả cước</option>
                                    <option value="receiver">Người nhận trả cước khi giao</option>
                                </select>
                            </div>
                        </div>

                        <div class="glass-form-grid-2" style="margin-bottom: 0;">
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Phương thức thanh toán cước</label>
                                <select id="glassCoPayMethod" class="form-control">
                                    <option value="cod">Thu tiền mặt khi giao (COD)</option>
                                    <option value="bank_qr">Chuyển khoản Ngân hàng (VietQR 24/7)</option>
                                    <option value="e_wallet">Ví điện tử (MoMo / VNPay)</option>
                                </select>
                            </div>
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Ghi chú cho tài xế</label>
                                <input type="text" id="glassCoNote" class="form-control" placeholder="Hàng dễ vỡ, gọi trước khi giao...">
                            </div>
                        </div>
                    </div>

                    <div class="glass-fee-summary">
                        <div style="font-size: 12.5px; color: #334155;">
                            Tổng KL: <strong id="glassCoSumWeight">0.5 kg</strong> · Thu hộ COD: <strong id="glassCoSumCod" style="color: #059669;">0 đ</strong>
                            <div style="margin-top: 3px; font-size: 12px; color: #475569;">
                                Shipper thu khi giao: <strong id="glassCoSumDriverCollect" style="color: #0f172a;">25.000 đ</strong>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <span style="font-size: 12px; color: #475569; font-weight: 600;">Cước phí dự kiến:</span>
                            <strong id="glassCoSumTotal" style="font-size: 19px; color: #1d4ed8; font-weight: 800; margin-left: 6px;">25.000 đ</strong>
                        </div>
                    </div>
                </form>
            `,
            footerHtml: `
                <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Hủy bỏ</button>
                <button type="submit" form="glassCreateOrderForm" id="glassCoSubmitBtn" class="glass-btn-submit">
                    <i class="fa-solid fa-check"></i> Xác Nhận Tạo Vận Đơn
                </button>
            `,
            onMount: (root, closeModal) => {
                const itemsWrap = root.querySelector("#glassCoItemsWrap");
                const alertEl = root.querySelector("#glassCreateOrderAlert");
                const shipTypeInput = root.querySelector("#glassCoShipType");
                const codInput = root.querySelector("#glassCoCod");
                const payerSelect = root.querySelector("#glassCoPayer");
                const methodSelect = root.querySelector("#glassCoPayMethod");

                const calc = () => {
                    let weight = 0;
                    itemsWrap.querySelectorAll(".glass-item-row").forEach(r => {
                        const q = parseInt(r.querySelector(".gi-qty").value) || 1;
                        const w = parseFloat(r.querySelector(".gi-weight").value) || 0;
                        weight += q * w;
                    });
                    weight = Math.round(weight * 10) / 10;
                    const extraKg = Math.max(0, weight - 1);
                    let subtotal = 25000 + Math.round(extraKg * 5000);
                    if (shipTypeInput.value === "express") subtotal = Math.round(subtotal * 1.5);
                    const cod = parseFloat(codInput.value) || 0;

                    if (methodSelect.value === "bank_qr" || methodSelect.value === "e_wallet") {
                        payerSelect.value = "sender";
                    }

                    let driverCollect = cod;
                    if (payerSelect.value === "receiver") {
                        driverCollect = cod + subtotal;
                    } else if (cod === 0 && methodSelect.value === "cod") {
                        driverCollect = subtotal;
                    }

                    root.querySelector("#glassCoSumWeight").textContent = `${weight} kg`;
                    root.querySelector("#glassCoSumCod").textContent = formatVnd(cod);
                    root.querySelector("#glassCoSumTotal").textContent = formatVnd(subtotal);
                    const dcEl = root.querySelector("#glassCoSumDriverCollect");
                    if (dcEl) dcEl.textContent = formatVnd(driverCollect);
                    return {
                        subtotal,
                        cod,
                        shipType: shipTypeInput.value,
                        shippingPayer: payerSelect.value,
                        paymentMethod: methodSelect.value
                    };
                };

                const addRow = (name = "", qty = 1, weight = 0.5) => {
                    const row = document.createElement("div");
                    row.className = "glass-item-row";
                    row.innerHTML = `
                        <input type="text" class="form-control gi-name" placeholder="Tên hàng hóa..." value="${escapeHtml(name)}" required>
                        <input type="number" class="form-control gi-qty" min="1" value="${qty}">
                        <input type="number" class="form-control gi-weight" step="0.1" min="0.1" value="${weight}">
                        <button type="button" class="glass-item-remove-btn" title="Xóa dòng"><i class="fa-solid fa-trash-can"></i></button>
                    `;
                    itemsWrap.appendChild(row);
                    row.querySelectorAll("input").forEach(inp => inp.addEventListener("input", calc));
                    row.querySelector(".glass-item-remove-btn").addEventListener("click", () => {
                        if (itemsWrap.querySelectorAll(".glass-item-row").length <= 1) {
                            notify("Đơn hàng cần ít nhất 1 mặt hàng", "warning");
                            return;
                        }
                        row.remove();
                        calc();
                    });
                    calc();
                };

                addRow("Bưu kiện tiêu chuẩn", 1, 0.5);
                root.querySelector("#glassCoAddItemBtn").addEventListener("click", () => addRow("", 1, 0.5));
                codInput.addEventListener("input", calc);
                payerSelect.addEventListener("change", () => {
                    if (payerSelect.value === "receiver" && (methodSelect.value === "bank_qr" || methodSelect.value === "e_wallet")) {
                        methodSelect.value = "cod";
                    }
                    calc();
                });
                methodSelect.addEventListener("change", calc);

                root.querySelectorAll("[data-ship-type]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        root.querySelectorAll("[data-ship-type]").forEach(b => b.classList.remove("selected"));
                        btn.classList.add("selected");
                        shipTypeInput.value = btn.dataset.shipType;
                        calc();
                    });
                });

                root.querySelector("#glassCreateOrderForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    alertEl.className = "glass-alert";
                    const pickup_address = root.querySelector("#glassCoPickupAddr").value.trim();
                    const receiver_name = root.querySelector("#glassCoReceiverName").value.trim();
                    const receiver_phone = root.querySelector("#glassCoReceiverPhone").value.trim();
                    const delivery_address = root.querySelector("#glassCoDeliveryAddr").value.trim();
                    const note = root.querySelector("#glassCoNote").value.trim();

                    if (!pickup_address || !receiver_name || !delivery_address) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Vui lòng điền đầy đủ địa chỉ lấy/giao và tên người nhận.";
                        return;
                    }
                    if (!/^(0[3|5|7|8|9])\d{8}$/.test(receiver_phone)) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Số điện thoại người nhận không hợp lệ (cần đủ 10 số).";
                        return;
                    }

                    const items = [];
                    itemsWrap.querySelectorAll(".glass-item-row").forEach(r => {
                        const item_name = r.querySelector(".gi-name").value.trim();
                        const quantity = parseInt(r.querySelector(".gi-qty").value) || 1;
                        const weight = parseFloat(r.querySelector(".gi-weight").value) || 0.1;
                        if (item_name) items.push({ item_name, quantity, weight, description: "Hàng hóa bưu kiện" });
                    });
                    if (items.length === 0) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Vui lòng nhập tên ít nhất 1 mặt hàng.";
                        return;
                    }

                    const { subtotal, cod, shipType, shippingPayer, paymentMethod } = calc();
                    const btn = root.querySelector("#glassCoSubmitBtn");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang tạo vận đơn...`;

                    try {
                        const res = await orderApi.createOrder({
                            customer_id: user ? user.id : undefined,
                            pickup_address,
                            delivery_address,
                            receiver_name,
                            receiver_phone,
                            shipping_type: shipType,
                            shipping_payer: shippingPayer,
                            payment_method: paymentMethod,
                            cod_amount: cod,
                            total_cost: subtotal,
                            note,
                            items
                        });
                        if (res && res.status && res.data) {
                            closeModal();
                            notify(`Tạo vận đơn #${res.data.order_code} thành công!`, "success");
                            refreshAfterDataChange(options.onSuccess);
                            if ((paymentMethod === "bank_qr" || paymentMethod === "e_wallet") && typeof openOrderPaymentModal === "function") {
                                setTimeout(() => openOrderPaymentModal(res.data.id, paymentMethod), 180);
                            }
                        } else {
                            throw new Error((res && res.message) || "Không thể tạo vận đơn");
                        }
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Lỗi khi tạo vận đơn";
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-check"></i> Xác Nhận Tạo Vận Đơn`;
                    }
                });
            }
        });
    };

    /* ────────────────────────────────────────────────────────────────
       3. MODAL ĐIỀU PHỐI / PHÂN CÔNG CHUYẾN (ASSIGN SHIPMENT MODAL)
       ──────────────────────────────────────────────────────────────── */
    window.openAssignShipmentModal = function (preselectedOrderId = null, options = {}) {
        const user = typeof getUser === "function" ? getUser() : null;
        if (!user || (user.role || "").toLowerCase() !== "admin") {
            notify("Chỉ Quản trị viên mới có quyền điều phối chuyến hàng", "warning");
            return;
        }
        if (typeof shippingApi === "undefined") {
            window.location.href = "/shipping/assign";
            return;
        }

        const modalId = "glassAssignShipmentModal";
        openGlassModal({
            id: modalId,
            title: "Điều Phối & Phân Công Chuyến",
            subtitle: "Gán vận đơn cho tài xế và tuyến vận chuyển ngay trên trang hiện tại",
            iconHtml: `<i class="fa-solid fa-truck-ramp-box" style="color: var(--primary);"></i>`,
            size: "",
            bodyHtml: `
                <div id="glassAssignAlert" class="glass-alert"></div>
                <form id="glassAssignForm">
                    <div class="glass-section-card">
                        <div class="form-group">
                            <label class="form-label">Vận đơn chờ phân công <span class="required">*</span></label>
                            <select id="glassAsOrder" class="form-control" required>
                                <option value="">-- Đang tải danh sách đơn chờ... --</option>
                            </select>
                        </div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Tài xế phụ trách</label>
                                <select id="glassAsDriver" class="form-control">
                                    <option value="">-- Đang tải tài xế... --</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label">Tuyến đường vận chuyển</label>
                                <select id="glassAsRoute" class="form-control">
                                    <option value="">-- Đang tải tuyến đường... --</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Điểm xuất phát / Kho tiếp nhận</label>
                            <input type="text" id="glassAsLocation" class="form-control" placeholder="Ví dụ: Kho Tổng Tân Bình, TP.HCM">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Ghi chú phân công</label>
                            <textarea id="glassAsNote" class="form-control" style="min-height: 64px;" placeholder="Ghi chú giao nhận cho tài xế..."></textarea>
                        </div>
                    </div>
                </form>
            `,
            footerHtml: `
                <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                <button type="submit" form="glassAssignForm" id="glassAsSubmitBtn" class="glass-btn-submit">
                    <i class="fa-solid fa-check"></i> Xác Nhận Điều Phối
                </button>
            `,
            onMount: async (root, closeModal) => {
                const orderSel = root.querySelector("#glassAsOrder");
                const driverSel = root.querySelector("#glassAsDriver");
                const routeSel = root.querySelector("#glassAsRoute");
                const alertEl = root.querySelector("#glassAssignAlert");

                try {
                    const [ordRes, drvRes, rtRes] = await Promise.all([
                        shippingApi.getUnassignedOrders(),
                        shippingApi.getDrivers(),
                        shippingApi.getRoutes()
                    ]);
                    const unassigned = (ordRes && ordRes.data) || [];
                    const drivers = (drvRes && drvRes.data) || [];
                    const routes = (rtRes && rtRes.data) || [];

                    orderSel.innerHTML = unassigned.length === 0
                        ? `<option value="">(Hiện không có vận đơn nào đang chờ điều phối)</option>`
                        : `<option value="">-- Chọn vận đơn (${unassigned.length} đơn chờ) --</option>` +
                        unassigned.map(o => `<option value="${o.id}" ${String(preselectedOrderId) === String(o.id) ? "selected" : ""}>#${escapeHtml(o.order_code)} — ${escapeHtml(o.receiver_name)} (${escapeHtml(o.delivery_address)})</option>`).join("");

                    driverSel.innerHTML = `<option value="">-- Chọn tài xế (hoặc gán sau) --</option>` +
                        drivers.map(d => `<option value="${d.id}">${escapeHtml(d.full_name)} (${escapeHtml(d.phone)})</option>`).join("");

                    routeSel.innerHTML = `<option value="">-- Chọn tuyến đường --</option>` +
                        routes.map(r => `<option value="${r.id}">${escapeHtml(r.name)}${r.distance ? " (" + r.distance + " km)" : ""}</option>`).join("");
                } catch (err) {
                    alertEl.className = "glass-alert error";
                    alertEl.textContent = "Không thể tải dữ liệu điều phối: " + (err.message || "Lỗi hệ thống");
                }

                root.querySelector("#glassAssignForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    alertEl.className = "glass-alert";
                    const orderId = orderSel.value;
                    if (!orderId) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Vui lòng chọn vận đơn cần phân công";
                        return;
                    }
                    const btn = root.querySelector("#glassAsSubmitBtn");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang điều phối...`;

                    try {
                        await shippingApi.createShipment({
                            order_id: parseInt(orderId, 10),
                            driver_id: driverSel.value ? parseInt(driverSel.value, 10) : null,
                            route_id: routeSel.value ? parseInt(routeSel.value, 10) : null,
                            initial_location: root.querySelector("#glassAsLocation").value.trim() || "Điểm tiếp nhận bưu kiện",
                            note: root.querySelector("#glassAsNote").value.trim() || "Khởi tạo chuyến vận chuyển"
                        });
                        closeModal();
                        notify("Điều phối chuyến hàng thành công!", "success");
                        refreshAfterDataChange(options.onSuccess);
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Không thể tạo chuyến hàng";
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-check"></i> Xác Nhận Điều Phối`;
                    }
                });
            }
        });
    };

    /* ────────────────────────────────────────────────────────────────
       4. MODAL HỒ SƠ TÀI KHOẢN & ĐỔI MẬT KHẨU (PROFILE MODAL)
       ──────────────────────────────────────────────────────────────── */
    window.openProfileModal = function (initialTab = "profile") {
        if (typeof isLoggedIn === "function" && !isLoggedIn()) {
            openAuthModal("login");
            return;
        }
        const user = typeof getUser === "function" ? getUser() : {};
        const role = (user && user.role ? user.role : "customer").toLowerCase();
        const modalId = "glassProfileModal";

        openGlassModal({
            id: modalId,
            title: "Hồ Sơ Tài Khoản",
            subtitle: `@${escapeHtml(user.username || "user")} · Cập nhật thông tin & bảo mật`,
            iconHtml: `<i class="fa-solid fa-user-gear" style="color: var(--primary);"></i>`,
            size: "",
            bodyHtml: `
                <div class="glass-tabs-bar">
                    <button type="button" class="glass-tab-btn ${initialTab !== "password" ? "active" : ""}" data-prof-tab="profile">
                        <i class="fa-solid fa-user-pen"></i> Thông tin cá nhân
                    </button>
                    <button type="button" class="glass-tab-btn ${initialTab === "password" ? "active" : ""}" data-prof-tab="password">
                        <i class="fa-solid fa-key"></i> Đổi mật khẩu
                    </button>
                </div>

                <div id="glassProfAlert" class="glass-alert"></div>

                <form id="glassProfForm" style="display: ${initialTab !== "password" ? "block" : "none"};">
                    <div class="glass-section-card">
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Tên đăng nhập</label>
                                <input type="text" id="glassProfUsername" class="form-control" readonly value="${escapeHtml(user.username || "")}">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Vai trò</label>
                                <input type="text" id="glassProfRole" class="form-control" readonly value="${escapeHtml(role === "admin" ? "Quản trị viên" : role === "driver" ? "Tài xế" : "Khách hàng")}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Họ và tên <span class="required">*</span></label>
                            <input type="text" id="glassProfFullName" class="form-control" required value="${escapeHtml(user.full_name || "")}">
                        </div>
                        <div class="glass-form-grid-2">
                            <div class="form-group">
                                <label class="form-label">Email <span class="required">*</span></label>
                                <input type="email" id="glassProfEmail" class="form-control" required value="${escapeHtml(user.email || "")}">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Số điện thoại</label>
                                <input type="tel" id="glassProfPhone" class="form-control" value="${escapeHtml(user.phone || "")}">
                            </div>
                        </div>
                        <div class="form-group" id="glassProfAddressWrap" style="display: ${role === "driver" ? "none" : "block"}; margin-bottom: 0;">
                            <label class="form-label">Địa chỉ mặc định</label>
                            <input type="text" id="glassProfAddress" class="form-control" value="${escapeHtml(user.address || "")}">
                        </div>
                        <div class="glass-form-grid-2" id="glassProfDriverWrap" style="display: ${role === "driver" ? "grid" : "none"}; margin-bottom: 0;">
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Loại phương tiện</label>
                                <input type="text" id="glassProfVehicle" class="form-control" value="${escapeHtml(user.vehicle_type || "")}">
                            </div>
                            <div class="form-group" style="margin-bottom: 0;">
                                <label class="form-label">Biển số xe</label>
                                <input type="text" id="glassProfPlate" class="form-control" value="${escapeHtml(user.license_plate || "")}">
                            </div>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;">
                        <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                        <button type="submit" id="glassProfSaveBtn" class="glass-btn-submit">
                            <i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi
                        </button>
                    </div>
                </form>

                <form id="glassPassForm" style="display: ${initialTab === "password" ? "block" : "none"};">
                    <div class="glass-section-card">
                        <div class="form-group">
                            <label class="form-label">Mật khẩu hiện tại <span class="required">*</span></label>
                            <input type="password" id="glassPassCurrent" class="form-control" required placeholder="Nhập mật khẩu đang dùng">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Mật khẩu mới <span class="required">*</span></label>
                            <input type="password" id="glassPassNew" class="form-control" required minlength="6" placeholder="Tối thiểu 6 ký tự">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Xác nhận mật khẩu mới <span class="required">*</span></label>
                            <input type="password" id="glassPassConfirm" class="form-control" required minlength="6" placeholder="Nhập lại mật khẩu mới">
                        </div>
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px;">
                        <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                        <button type="submit" id="glassPassSubmitBtn" class="glass-btn-submit">
                            <i class="fa-solid fa-shield-halved"></i> Cập nhật mật khẩu
                        </button>
                    </div>
                </form>
            `,
            onMount: async (root) => {
                const alertEl = root.querySelector("#glassProfAlert");
                const profForm = root.querySelector("#glassProfForm");
                const passForm = root.querySelector("#glassPassForm");

                root.querySelectorAll("[data-prof-tab]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        alertEl.className = "glass-alert";
                        const tab = btn.dataset.profTab;
                        root.querySelectorAll("[data-prof-tab]").forEach(b => b.classList.toggle("active", b === btn));
                        profForm.style.display = tab === "profile" ? "block" : "none";
                        passForm.style.display = tab === "password" ? "block" : "none";
                    });
                });

                try {
                    const me = await authApi.getMe();
                    if (me && me.data) {
                        saveUser(me.data);
                        root.querySelector("#glassProfFullName").value = me.data.full_name || "";
                        root.querySelector("#glassProfEmail").value = me.data.email || "";
                        root.querySelector("#glassProfPhone").value = me.data.phone || "";
                        const addrEl = root.querySelector("#glassProfAddress");
                        if (addrEl) addrEl.value = me.data.address || "";
                    }
                } catch (_) {}

                profForm.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    alertEl.className = "glass-alert";
                    const btn = root.querySelector("#glassProfSaveBtn");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;
                    try {
                        const res = await authApi.updateProfile({
                            full_name: root.querySelector("#glassProfFullName").value.trim(),
                            email: root.querySelector("#glassProfEmail").value.trim(),
                            phone: root.querySelector("#glassProfPhone").value.trim(),
                            address: root.querySelector("#glassProfAddress") ? root.querySelector("#glassProfAddress").value.trim() : null,
                            vehicle_type: root.querySelector("#glassProfVehicle") ? root.querySelector("#glassProfVehicle").value.trim() : null,
                            license_plate: root.querySelector("#glassProfPlate") ? root.querySelector("#glassProfPlate").value.trim() : null
                        });
                        if (res && res.data) {
                            saveUser(res.data);
                            if (typeof renderNavbar === "function") renderNavbar();
                            if (typeof syncHomeFooter === "function") syncHomeFooter(true, res.data);
                            if (typeof updateWsBanner === "function") updateWsBanner(res.data);
                            alertEl.className = "glass-alert success";
                            alertEl.textContent = "Đã lưu thông tin hồ sơ tài khoản!";
                            notify("Cập nhật hồ sơ thành công!", "success");
                        }
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Không thể cập nhật hồ sơ";
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Lưu thay đổi`;
                    }
                });

                passForm.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    alertEl.className = "glass-alert";
                    const curP = root.querySelector("#glassPassCurrent").value;
                    const newP = root.querySelector("#glassPassNew").value;
                    const cfmP = root.querySelector("#glassPassConfirm").value;
                    if (newP.length < 6 || newP !== cfmP) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Mật khẩu mới cần tối thiểu 6 ký tự và trùng khớp.";
                        return;
                    }
                    const btn = root.querySelector("#glassPassSubmitBtn");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang cập nhật...`;
                    try {
                        await authApi.changePassword(curP, newP);
                        passForm.reset();
                        alertEl.className = "glass-alert success";
                        alertEl.textContent = "Đổi mật khẩu thành công!";
                        notify("Đổi mật khẩu thành công!", "success");
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Mật khẩu hiện tại không đúng";
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-shield-halved"></i> Cập nhật mật khẩu`;
                    }
                });
            }
        });
    };

    /* ────────────────────────────────────────────────────────────────
       5. MODAL XEM CHI TIẾT ĐƠN HÀNG NHANH (QUICK ORDER DETAIL MODAL)
       ──────────────────────────────────────────────────────────────── */
    window.openOrderDetailModal = async function (orderId) {
        if (typeof orderApi === "undefined") {
            window.location.href = `/orders/${orderId}`;
            return;
        }
        const modalId = "glassOrderDetailModal";
        openGlassModal({
            id: modalId,
            title: "Chi Tiết Vận Đơn",
            subtitle: "Xem nhanh thông tin & thao tác ngay không cần rời trang",
            iconHtml: `<i class="fa-solid fa-file-invoice" style="color: var(--primary);"></i>`,
            size: "",
            bodyHtml: `<div style="text-align: center; padding: 36px; color: #475569;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải thông tin vận đơn...</div>`,
            footerHtml: `<a href="/orders/${orderId}" class="glass-btn-ghost"><i class="fa-solid fa-up-right-from-square"></i> Trang chi tiết &amp; In phiếu</a>`
        });

        try {
            const res = await orderApi.getOrder(orderId);
            const order = res && res.data ? res.data : null;
            if (!order) throw new Error("Không tìm thấy đơn hàng");
            const meta = getStatusBadgeMeta(order.status);
            const payMeta = getPaymentBadgeMeta(order.payment_status);
            const user = typeof getUser === "function" ? getUser() : null;
            const role = (user && user.role ? user.role : "").toLowerCase();
            const ost = (order.status || "").toLowerCase();
            const pst = (order.payment_status || "unpaid").toLowerCase();
            const methodLabel = order.payment_method === "bank_qr" ? "Chuyển khoản VietQR" : order.payment_method === "e_wallet" ? "Ví MoMo / VNPay" : "Tiền mặt (COD)";
            const payerLabel = order.shipping_payer === "receiver" ? "Người nhận trả cước" : "Người gửi trả cước";

            const itemsHtml = (order.items && order.items.length)
                ? order.items.map(it => `<div style="display:flex;justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px dashed rgba(148,163,184,0.3);"><span>${escapeHtml(it.item_name)} × ${it.quantity}</span><strong>${it.weight} kg</strong></div>`).join("")
                : `<div style="font-size:13px;color:#64748b;">Chưa có kê khai kiện hàng chi tiết.</div>`;

            const modal = document.getElementById(modalId);
            if (!modal) return;
            const titleEl = modal.querySelector(".glass-modal-title span");
            if (titleEl) titleEl.textContent = `Vận đơn #${order.order_code}`;

            const bodyEl = modal.querySelector(".glass-modal-body");
            bodyEl.innerHTML = `
                <div class="glass-section-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                    <div>
                        <span class="order-code-badge" style="font-size:14px;">#${escapeHtml(order.order_code)}</span>
                        <span class="status-tag ${meta.cls}" style="margin-left:8px;">${escapeHtml(meta.label)}</span>
                        <span class="status-tag ${payMeta.cls}" style="margin-left:6px;">${escapeHtml(payMeta.label)}</span>
                    </div>
                    <div style="font-size:12.5px;color:#475569;">${order.shipping_type === "express" ? "⚡ Giao Hỏa Tốc" : "🚚 Giao Tiêu Chuẩn"}</div>
                </div>
                <div class="glass-form-grid-2">
                    <div class="glass-section-card">
                        <div class="glass-section-title"><i class="fa-solid fa-location-dot" style="color:#2563eb;"></i> Điểm lấy hàng</div>
                        <div style="font-size:13px;color:#334155;">${escapeHtml(order.pickup_address || "--")}</div>
                    </div>
                    <div class="glass-section-card">
                        <div class="glass-section-title"><i class="fa-solid fa-map-pin" style="color:#059669;"></i> Người nhận</div>
                        <div style="font-size:13.5px;font-weight:700;">${escapeHtml(order.receiver_name)} · ${escapeHtml(order.receiver_phone)}</div>
                        <div style="font-size:12.5px;color:#475569;margin-top:3px;">${escapeHtml(order.delivery_address)}</div>
                    </div>
                </div>
                <div class="glass-section-card">
                    <div class="glass-section-title"><i class="fa-solid fa-boxes-stacked" style="color:#ea580c;"></i> Kiện hàng &amp; Thanh toán</div>
                    ${itemsHtml}
                    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:10px;font-size:12.5px;color:#475569;">
                        <span>Hình thức: <strong>${methodLabel}</strong></span>
                        <span>Bên trả cước: <strong>${payerLabel}</strong></span>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:13.5px;">
                        <span>Thu hộ COD: <strong>${formatVnd(order.cod_amount || 0)}</strong></span>
                        <span>Tổng cước: <strong style="color:#1d4ed8;font-size:16px;">${formatVnd(order.total_cost || 0)}</strong></span>
                    </div>
                </div>
            `;

            const footerEl = modal.querySelector(".glass-modal-footer");
            let btns = `<button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>`;
            btns += `<a href="/tracking?code=${encodeURIComponent(order.order_code)}" class="glass-btn-ghost"><i class="fa-solid fa-location-crosshairs"></i> Lộ trình</a>`;
            if ((role === "admin" || role === "customer") && ost !== "cancelled" && pst === "unpaid" && typeof paymentApi !== "undefined") {
                btns += `<button type="button" id="glassOdPayBtn" class="glass-btn-submit"><i class="fa-solid fa-qrcode"></i> Thanh toán cước</button>`;
            }
            if ((role === "admin" || role === "driver") && (ost === "shipping" || ost === "delivered") && pst === "unpaid" && typeof paymentApi !== "undefined") {
                btns += `<button type="button" id="glassOdCollectBtn" class="glass-btn-submit" style="background:linear-gradient(135deg,#059669,#047857);"><i class="fa-solid fa-hand-holding-dollar"></i> Xác nhận thu COD</button>`;
            }
            if (role === "admin" && pst === "cod_collected" && typeof paymentApi !== "undefined") {
                btns += `<button type="button" id="glassOdSettleBtn" class="glass-btn-submit"><i class="fa-solid fa-money-check-dollar"></i> Đối soát COD</button>`;
            }
            if (role === "admin" && ost === "pending") {
                btns += `<button type="button" id="glassOdConfirmBtn" class="glass-btn-submit"><i class="fa-solid fa-check"></i> Duyệt đơn</button>`;
            }
            if (role === "admin" && !["delivered", "cancelled"].includes(ost)) {
                btns += `<button type="button" id="glassOdAssignBtn" class="glass-btn-ghost"><i class="fa-solid fa-route"></i> Điều phối</button>`;
            }
            btns += `<a href="/orders/${order.id}" class="glass-btn-ghost"><i class="fa-solid fa-print"></i> Trang in phiếu</a>`;
            footerEl.innerHTML = btns;

            const payBtn = modal.querySelector("#glassOdPayBtn");
            if (payBtn) {
                payBtn.addEventListener("click", () => {
                    closeGlassModal(modalId);
                    openOrderPaymentModal(order.id, order.payment_method === "e_wallet" ? "e_wallet" : "bank_qr");
                });
            }
            const collectBtn = modal.querySelector("#glassOdCollectBtn");
            if (collectBtn) {
                collectBtn.addEventListener("click", async () => {
                    collectBtn.disabled = true;
                    try {
                        await paymentApi.collectCod(order.id);
                        closeGlassModal(modalId);
                        notify("Đã xác nhận thu tiền mặt từ người nhận!", "success");
                        refreshAfterDataChange();
                    } catch (err) {
                        notify(err.message || "Không thể xác nhận thu tiền", "error");
                        collectBtn.disabled = false;
                    }
                });
            }
            const settleBtn = modal.querySelector("#glassOdSettleBtn");
            if (settleBtn) {
                settleBtn.addEventListener("click", async () => {
                    settleBtn.disabled = true;
                    try {
                        await paymentApi.settleCod(order.id);
                        closeGlassModal(modalId);
                        notify("Đối soát & hoàn trả COD thành công!", "success");
                        refreshAfterDataChange();
                    } catch (err) {
                        notify(err.message || "Không thể đối soát", "error");
                        settleBtn.disabled = false;
                    }
                });
            }

            const cfmBtn = modal.querySelector("#glassOdConfirmBtn");
            if (cfmBtn) {
                cfmBtn.addEventListener("click", async () => {
                    cfmBtn.disabled = true;
                    try {
                        await orderApi.confirmOrder(order.id);
                        closeGlassModal(modalId);
                        notify("Đã duyệt đơn hàng!", "success");
                        refreshAfterDataChange();
                    } catch (err) {
                        notify(err.message || "Không thể duyệt đơn", "error");
                        cfmBtn.disabled = false;
                    }
                });
            }
            const asgBtn = modal.querySelector("#glassOdAssignBtn");
            if (asgBtn) {
                asgBtn.addEventListener("click", () => {
                    closeGlassModal(modalId);
                    openAssignShipmentModal(order.id);
                });
            }
        } catch (err) {
            const modal = document.getElementById(modalId);
            if (modal) {
                modal.querySelector(".glass-modal-body").innerHTML = `<div class="glass-alert error" style="display:block;">${escapeHtml(err.message || "Lỗi tải chi tiết đơn")}</div>`;
            }
        }
    };

    /* ────────────────────────────────────────────────────────────────
       6. MODAL CẬP NHẬT TRẠNG THÁI CHUYẾN (DRIVER & ADMIN)
       ──────────────────────────────────────────────────────────────── */
    window.openUpdateShipmentStatusModal = function (shipmentId, shipmentCode = "", currentStatus = "waiting", onSuccess = null) {
        if (typeof isLoggedIn === "function" && !isLoggedIn()) {
            openAuthModal("login");
            return;
        }
        const user = typeof getUser === "function" ? getUser() : null;
        const role = (user && user.role ? user.role : "").toLowerCase();
        if (role !== "admin" && role !== "driver") {
            notify("Chỉ Quản trị viên hoặc Tài xế mới có quyền cập nhật tiến độ chuyến hàng", "warning");
            return;
        }
        if (typeof shippingApi === "undefined") {
            window.location.href = "/shipping";
            return;
        }

        const modalId = "glassUpdateStatusModal";
        const meta = getStatusBadgeMeta(currentStatus);

        openGlassModal({
            id: modalId,
            title: "Cập Nhật Tiến Độ & Vị Trí",
            subtitle: "Cập nhật trạng thái chặng giao hàng và vị trí checkpoint hiện tại",
            iconHtml: `<i class="fa-solid fa-truck-fast" style="color: var(--primary);"></i>`,
            size: "sm",
            bodyHtml: `
                <div id="glassUsAlert" class="glass-alert"></div>
                <form id="glassUsForm">
                    <div class="glass-section-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                        <div>
                            <div style="font-size:11.5px;color:#475569;">Chuyến vận chuyển</div>
                            <div style="font-size:16px;font-weight:800;font-family:monospace;color:var(--primary);">#${escapeHtml(shipmentCode || shipmentId)}</div>
                        </div>
                        <span class="status-tag ${meta.cls}">${escapeHtml(meta.label)}</span>
                    </div>

                    <div class="glass-section-card">
                        <div class="form-group">
                            <label class="form-label">Trạng thái mới <span class="required">*</span></label>
                            <select id="glassUsStatus" class="form-control" required>
                                <option value="waiting">Chờ lấy hàng (Waiting)</option>
                                <option value="in_transit">Đang trung chuyển (In Transit)</option>
                                <option value="at_warehouse">Tại kho trung chuyển (At Warehouse)</option>
                                <option value="delivering">Đang giao tận tay (Delivering)</option>
                                <option value="completed">Giao thành công (Completed)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Vị trí checkpoint hiện tại <span class="required">*</span></label>
                            <input type="text" id="glassUsLocation" class="form-control" required placeholder="Ví dụ: Kho Hải Châu, Đà Nẵng hoặc 123 Nguyễn Trãi...">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label class="form-label">Ghi chú hành trình</label>
                            <textarea id="glassUsNote" class="form-control" style="min-height: 64px;" placeholder="Đã rời kho, đang giao người nhận..."></textarea>
                        </div>
                    </div>
                </form>
            `,
            footerHtml: `
                <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Hủy</button>
                <button type="submit" form="glassUsForm" id="glassUsSubmitBtn" class="glass-btn-submit">
                    <i class="fa-solid fa-check"></i> Lưu Cập Nhật
                </button>
            `,
            onMount: (root, closeModal) => {
                const statusSel = root.querySelector("#glassUsStatus");
                const alertEl = root.querySelector("#glassUsAlert");
                if (statusSel && currentStatus) {
                    statusSel.value = String(currentStatus).toLowerCase();
                }

                root.querySelector("#glassUsForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    alertEl.className = "glass-alert";
                    const location = root.querySelector("#glassUsLocation").value.trim();
                    const note = root.querySelector("#glassUsNote").value.trim();
                    if (!location) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = "Vui lòng nhập vị trí checkpoint hiện tại.";
                        return;
                    }

                    const btn = root.querySelector("#glassUsSubmitBtn");
                    btn.disabled = true;
                    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

                    try {
                        await shippingApi.updateShipmentStatus(shipmentId, {
                            status: statusSel.value,
                            location,
                            note: note || "Cập nhật tiến độ vận chuyển"
                        });
                        closeModal();
                        notify("Cập nhật trạng thái và vị trí chuyến hàng thành công!", "success");
                        refreshAfterDataChange(onSuccess);
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Không thể cập nhật tiến độ";
                        btn.disabled = false;
                        btn.innerHTML = `<i class="fa-solid fa-check"></i> Lưu Cập Nhật`;
                    }
                });
            }
        });
    };

    /* ────────────────────────────────────────────────────────────────
       7. MODAL THANH TOÁN CƯỚC TRỰC TUYẾN (VIETQR / VÍ ĐIỆN TỬ)
       ──────────────────────────────────────────────────────────────── */
    window.openOrderPaymentModal = async function (orderId, preferredMethod = "bank_qr", onSuccess = null) {
        if (typeof isLoggedIn === "function" && !isLoggedIn()) {
            openAuthModal("login");
            return;
        }
        if (typeof paymentApi === "undefined") {
            notify("Chưa nạp module Payment API", "error");
            return;
        }

        const modalId = "glassOrderPaymentModal";
        openGlassModal({
            id: modalId,
            title: "Thanh Toán Cước Vận Chuyển",
            subtitle: "Quét mã QR hoặc thanh toán trực tuyến qua cổng giả lập",
            iconHtml: `<i class="fa-solid fa-qrcode" style="color: var(--primary);"></i>`,
            size: "",
            bodyHtml: `<div style="text-align:center;padding:36px;color:#475569;"><i class="fa-solid fa-spinner fa-spin"></i> Đang khởi tạo thông tin thanh toán...</div>`,
            footerHtml: `<button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>`
        });

        try {
            const res = await paymentApi.getPaymentByOrder(orderId);
            const p = res && res.data ? res.data : null;
            if (!p) throw new Error("Không tìm thấy thông tin thanh toán đơn hàng");

            const modal = document.getElementById(modalId);
            if (!modal) return;

            let selectedMethod = (preferredMethod === "e_wallet" || p.payment_method === "e_wallet") ? "e_wallet" : "bank_qr";
            const payMeta = getPaymentBadgeMeta(p.payment_status);

            const bodyEl = modal.querySelector(".glass-modal-body");
            bodyEl.innerHTML = `
                <div id="glassPayAlert" class="glass-alert"></div>
                <div class="glass-section-card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                    <div>
                        <div style="font-size:12px;color:#475569;">Mã vận đơn · Mã giao dịch</div>
                        <div style="font-weight:800;font-size:14.5px;">#${escapeHtml(p.order_code)} <span style="color:#64748b;font-weight:600;font-size:12px;">(${escapeHtml(p.transaction_code)})</span></div>
                    </div>
                    <span class="status-tag ${payMeta.cls}">${escapeHtml(payMeta.label)}</span>
                </div>

                <div class="glass-tabs-bar">
                    <button type="button" class="glass-tab-btn ${selectedMethod === "bank_qr" ? "active" : ""}" data-pay-tab="bank_qr">
                        <i class="fa-solid fa-building-columns"></i> VietQR Ngân hàng 24/7
                    </button>
                    <button type="button" class="glass-tab-btn ${selectedMethod === "e_wallet" ? "active" : ""}" data-pay-tab="e_wallet">
                        <i class="fa-solid fa-wallet"></i> Ví MoMo / VNPay
                    </button>
                </div>

                <div class="glass-section-card" style="display:grid;grid-template-columns:154px 1fr;gap:18px;align-items:center;">
                    <div style="background:#ffffff;padding:10px;border-radius:14px;border:1px solid rgba(148,163,184,0.3);display:flex;flex-direction:column;align-items:center;justify-content:center;">
                        <div id="glassPayQrBox" style="width:130px;height:130px;display:flex;align-items:center;justify-content:center;"></div>
                        <div style="font-size:10.5px;color:#64748b;margin-top:6px;font-weight:700;">Quét bằng App Ngân hàng / Ví</div>
                    </div>

                    <div style="font-size:13px;line-height:1.7;">
                        <div id="glassPayMethodTitle" style="font-weight:800;font-size:14px;color:#0f172a;margin-bottom:6px;">
                            ${selectedMethod === "e_wallet" ? "Cổng thanh toán Ví Điện Tử MoMo / VNPay" : escapeHtml(p.bank_name || "MB Bank (MBB)")}
                        </div>
                        <div>Số tài khoản / Ví: <strong style="font-family:monospace;color:var(--primary);">${escapeHtml(p.bank_account || "0368889999")}</strong></div>
                        <div>Chủ tài khoản: <strong>${escapeHtml(p.bank_account_name || "CONG TY LOGISTICS EXPRESS")}</strong></div>
                        <div>Nội dung CK: <strong style="font-family:monospace;color:#059669;">${escapeHtml(p.transfer_content || ("TT " + p.order_code))}</strong></div>
                        <div style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(148,163,184,0.35);display:flex;justify-content:space-between;align-items:baseline;">
                            <span>Số tiền cước cần thanh toán:</span>
                            <strong style="font-size:18px;color:#1d4ed8;font-weight:800;">${formatVnd(p.shipping_fee)}</strong>
                        </div>
                        ${Number(p.cod_amount || 0) > 0 ? `<div style="font-size:11.5px;color:#475569;margin-top:3px;"><i class="fa-solid fa-circle-info" style="color:var(--primary);"></i> Khoản thu hộ COD ${formatVnd(p.cod_amount)} sẽ được tài xế thu riêng khi giao hàng.</div>` : ""}
                    </div>
                </div>
            `;

            const renderQr = (method) => {
                const box = modal.querySelector("#glassPayQrBox");
                if (!box) return;
                box.innerHTML = "";
                const qrData = `${method.toUpperCase()}|${p.bank_account}|${Math.round(p.shipping_fee)}|${p.transfer_content}`;
                if (typeof QRCode !== "undefined") {
                    new QRCode(box, {
                        text: qrData,
                        width: 126,
                        height: 126,
                        colorDark: method === "e_wallet" ? "#ae2070" : "#0f172a",
                        colorLight: "#ffffff"
                    });
                } else {
                    box.innerHTML = `<div style="width:126px;height:126px;background:repeating-linear-gradient(45deg,#0f172a,#0f172a 6px,#ffffff 6px,#ffffff 12px);border-radius:8px;display:flex;align-items:center;justify-content:center;"><span style="background:#ffffff;padding:4px 8px;border-radius:6px;font-weight:800;font-size:11px;">QR ${escapeHtml(p.order_code.slice(-6))}</span></div>`;
                }
            };
            renderQr(selectedMethod);

            modal.querySelectorAll("[data-pay-tab]").forEach(btn => {
                btn.addEventListener("click", () => {
                    selectedMethod = btn.dataset.payTab;
                    modal.querySelectorAll("[data-pay-tab]").forEach(b => b.classList.toggle("active", b === btn));
                    const titleEl = modal.querySelector("#glassPayMethodTitle");
                    if (titleEl) {
                        titleEl.textContent = selectedMethod === "e_wallet"
                            ? "Cổng thanh toán Ví Điện Tử MoMo / VNPay"
                            : (p.bank_name || "MB Bank (MBB)");
                    }
                    renderQr(selectedMethod);
                });
            });

            const footerEl = modal.querySelector(".glass-modal-footer");
            const canPay = !["paid", "settled", "refunded"].includes((p.payment_status || "").toLowerCase()) && (p.order_status || "").toLowerCase() !== "cancelled";
            footerEl.innerHTML = `
                <button type="button" class="glass-btn-ghost" data-close-modal="${modalId}">Đóng</button>
                <button type="button" id="glassPayCopyBtn" class="glass-btn-ghost"><i class="fa-solid fa-copy"></i> Copy nội dung CK</button>
                ${canPay ? `<button type="button" id="glassPayConfirmBtn" class="glass-btn-submit"><i class="fa-solid fa-circle-check"></i> Xác Nhận Đã Thanh Toán</button>` : ""}
            `;

            const copyBtn = modal.querySelector("#glassPayCopyBtn");
            if (copyBtn) {
                copyBtn.addEventListener("click", () => {
                    const txt = p.transfer_content || `TT ${p.order_code}`;
                    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
                    notify(`Đã sao chép nội dung: ${txt}`, "info");
                });
            }

            const confirmBtn = modal.querySelector("#glassPayConfirmBtn");
            if (confirmBtn) {
                confirmBtn.addEventListener("click", async () => {
                    const alertEl = modal.querySelector("#glassPayAlert");
                    alertEl.className = "glass-alert";
                    confirmBtn.disabled = true;
                    confirmBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang xác nhận giao dịch...`;
                    try {
                        await paymentApi.payOrder(orderId, selectedMethod, `Thanh toán qua ${selectedMethod}`);
                        closeGlassModal(modalId);
                        notify(`Thanh toán cước đơn #${p.order_code} thành công!`, "success");
                        refreshAfterDataChange(onSuccess);
                    } catch (err) {
                        alertEl.className = "glass-alert error";
                        alertEl.textContent = err.message || "Thanh toán thất bại";
                        confirmBtn.disabled = false;
                        confirmBtn.innerHTML = `<i class="fa-solid fa-circle-check"></i> Xác Nhận Đã Thanh Toán`;
                    }
                });
            }
        } catch (err) {
            const modal = document.getElementById(modalId);
            if (modal) {
                modal.querySelector(".glass-modal-body").innerHTML = `<div class="glass-alert error" style="display:block;">${escapeHtml(err.message || "Lỗi khởi tạo thanh toán")}</div>`;
            }
        }
    };
})();
