// Users & Profile Controller
let currentUserTab = "customers";
let currentCustomerPage = 1;
let totalCustomerPages = 1;
let currentDriverPage = 1;
let totalDriverPages = 1;
let currentUserQuery = "";

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Kiểm tra xác thực bắt buộc
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    // 2. Cập nhật thông tin User trên Sidebar
    const user = typeof getUser === "function" ? getUser() : null;
    if (user) {
        updateSidebarUserInfo(user);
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
    if (document.getElementById("formUpdateProfile")) {
        initProfilePage();
    } else if (document.getElementById("customersTable")) {
        initUsersListPage();
    }
});

function updateSidebarUserInfo(user) {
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

    const hideMenuItemByHref = (href, shouldHide) => {
        const link = document.querySelector(`.sidebar-nav a[href="${href}"]`);
        if (link && link.parentElement) {
            link.parentElement.style.display = shouldHide ? "none" : "";
        }
    };
    hideMenuItemByHref("/shipping", role === "customer");
    hideMenuItemByHref("/users", role !== "admin");
    hideMenuItemByHref("/orders/create", role === "driver");
}

/* ════════════════════════════════════════════════════════════════
   A. LOGIC TRANG HỒ SƠ TÀI KHOẢN (/profile)
   ════════════════════════════════════════════════════════════════ */
async function initProfilePage() {
    // Tải dữ liệu profile mới nhất từ server
    try {
        const res = await authApi.getMe();
        if (res && res.data) {
            saveUser(res.data);
            populateProfileForm(res.data);
            updateSidebarUserInfo(res.data);
        }
    } catch (err) {
        console.error("Lỗi nạp profile:", err);
        const cached = getUser();
        if (cached) populateProfileForm(cached);
    }

    // Submit Form Cập nhật thông tin cá nhân
    const formProfile = document.getElementById("formUpdateProfile");
    if (formProfile) {
        formProfile.addEventListener("submit", handleUpdateProfileSubmit);
    }

    // Submit Form Đổi mật khẩu
    const formChangePass = document.getElementById("formChangePassword");
    if (formChangePass) {
        formChangePass.addEventListener("submit", handleChangePasswordSubmit);
    }
}

function populateProfileForm(user) {
    if (!user) return;

    // Header card
    const nameEl = document.getElementById("profileHeaderName");
    const subEl = document.getElementById("profileHeaderSub");
    const roleEl = document.getElementById("profileHeaderRole");
    const avatarEl = document.getElementById("profileHeaderAvatar");

    const displayName = user.full_name || user.username || "Người dùng";
    if (nameEl) nameEl.textContent = displayName;
    if (subEl) subEl.textContent = `@${user.username} • ${user.email}`;

    let roleText = "Khách hàng thân thiết";
    let roleIcon = '<i class="fa-solid fa-user-tag"></i>';
    const role = (user.role || "").toLowerCase();
    if (role === "driver") {
        roleText = "Tài xế vận chuyển";
        roleIcon = '<i class="fa-solid fa-motorcycle"></i>';
    } else if (role === "admin") {
        roleText = "Quản trị viên hệ thống";
        roleIcon = '<i class="fa-solid fa-shield-halved"></i>';
    }

    if (roleEl) roleEl.innerHTML = `${roleIcon} ${roleText}`;
    if (avatarEl) {
        avatarEl.textContent = displayName.trim().charAt(0).toUpperCase();
    }

    // Form inputs
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || "";
    };

    setVal("profUsername", user.username);
    setVal("profRole", roleText);
    setVal("profFullName", user.full_name || user.username);
    setVal("profEmail", user.email);
    setVal("profPhone", user.phone);
    setVal("profAddress", user.address);
    setVal("profVehicleType", user.vehicle_type);
    setVal("profLicensePlate", user.license_plate);

    // Hiển thị/ẩn thông tin riêng của tài xế
    const driverFields = document.getElementById("profDriverFields");
    const addressContainer = document.getElementById("profAddressContainer");

    if (role === "driver") {
        if (driverFields) driverFields.style.display = "block";
        if (addressContainer) addressContainer.style.display = "none";
    } else {
        if (driverFields) driverFields.style.display = "none";
        if (addressContainer) addressContainer.style.display = "block";
    }
}

async function handleUpdateProfileSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitProfile");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

    const payload = {
        full_name: document.getElementById("profFullName").value.trim(),
        email: document.getElementById("profEmail").value.trim(),
        phone: document.getElementById("profPhone").value.trim(),
        address: document.getElementById("profAddress") ? document.getElementById("profAddress").value.trim() : null,
        vehicle_type: document.getElementById("profVehicleType") ? document.getElementById("profVehicleType").value.trim() : null,
        license_plate: document.getElementById("profLicensePlate") ? document.getElementById("profLicensePlate").value.trim() : null,
    };

    try {
        const res = await authApi.updateProfile(payload);
        if (res && res.data) {
            saveUser(res.data);
            populateProfileForm(res.data);
            updateSidebarUserInfo(res.data);
            if (typeof showToast === "function") showToast("Cập nhật hồ sơ tài khoản thành công!", "success");
        }
    } catch (err) {
        console.error("Lỗi cập nhật profile:", err);
        if (typeof showToast === "function") showToast(err.message || "Không thể cập nhật hồ sơ", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Lưu Thay Đổi`;
    }
}

async function handleChangePasswordSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitChangePass");
    const currentPass = document.getElementById("currentPassword").value;
    const newPass = document.getElementById("newPassword").value;
    const confirmPass = document.getElementById("confirmNewPassword").value;

    if (newPass !== confirmPass) {
        if (typeof showToast === "function") showToast("Mật khẩu mới và xác nhận mật khẩu không khớp", "error");
        return;
    }

    if (newPass.length < 6) {
        if (typeof showToast === "function") showToast("Mật khẩu mới phải có ít nhất 6 ký tự", "error");
        return;
    }

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang cập nhật...`;

    try {
        await authApi.changePassword(currentPass, newPass);
        if (typeof showToast === "function") showToast("Đổi mật khẩu thành công!", "success");
        document.getElementById("formChangePassword").reset();
    } catch (err) {
        console.error("Lỗi đổi mật khẩu:", err);
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi đổi mật khẩu", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-shield-halved"></i> Cập Nhật Mật Khẩu`;
    }
}

/* ════════════════════════════════════════════════════════════════
   B. LOGIC TRANG KHÁCH HÀNG & TÀI XẾ (/users)
   ════════════════════════════════════════════════════════════════ */
function initUsersListPage() {
    loadUserStats();
    loadActiveTabTable();

    // Nút làm mới
    const btnRefresh = document.getElementById("btnRefreshUsers");
    if (btnRefresh) {
        btnRefresh.addEventListener("click", () => {
            loadUserStats();
            loadActiveTabTable();
            if (typeof showToast === "function") showToast("Đã làm mới dữ liệu người dùng", "info");
        });
    }

    // Chuyển Tab
    const tabCust = document.getElementById("tabCustomersBtn");
    const tabDriver = document.getElementById("tabDriversBtn");
    const viewCust = document.getElementById("customersViewContainer");
    const viewDriver = document.getElementById("driversViewContainer");

    if (tabCust && tabDriver) {
        tabCust.addEventListener("click", () => {
            currentUserTab = "customers";
            tabCust.classList.add("active");
            tabDriver.classList.remove("active");
            viewCust.style.display = "block";
            viewDriver.style.display = "none";
            loadCustomersTable();
        });

        tabDriver.addEventListener("click", () => {
            currentUserTab = "drivers";
            tabDriver.classList.add("active");
            tabCust.classList.remove("active");
            viewCust.style.display = "none";
            viewDriver.style.display = "block";
            loadDriversTable();
        });
    }

    // Tìm kiếm với Debounce
    const searchInput = document.getElementById("userSearchInput");
    let searchTimer = null;
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                currentUserQuery = e.target.value.trim();
                if (currentUserTab === "customers") {
                    currentCustomerPage = 1;
                    loadCustomersTable();
                } else {
                    currentDriverPage = 1;
                    loadDriversTable();
                }
            }, 350);
        });
    }

    // Phân trang
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");
    if (btnPrev) {
        btnPrev.addEventListener("click", () => {
            if (currentUserTab === "customers" && currentCustomerPage > 1) {
                currentCustomerPage--;
                loadCustomersTable();
            } else if (currentUserTab === "drivers" && currentDriverPage > 1) {
                currentDriverPage--;
                loadDriversTable();
            }
        });
    }
    if (btnNext) {
        btnNext.addEventListener("click", () => {
            if (currentUserTab === "customers" && currentCustomerPage < totalCustomerPages) {
                currentCustomerPage++;
                loadCustomersTable();
            } else if (currentUserTab === "drivers" && currentDriverPage < totalDriverPages) {
                currentDriverPage++;
                loadDriversTable();
            }
        });
    }

    // ── Xử lý Modal Khách Hàng ──
    const btnOpenCust = document.getElementById("btnOpenCreateCustomerModal");
    const modalCust = document.getElementById("modalCustomer");
    const btnCloseCust = document.getElementById("btnCloseCustomerModal");
    const btnCancelCust = document.getElementById("btnCancelCustomerModal");

    if (btnOpenCust) {
        btnOpenCust.addEventListener("click", () => {
            document.getElementById("modalCustomerTitle").innerHTML = `<i class="fa-solid fa-user-plus" style="color: var(--primary); margin-right: 8px;"></i> Thêm Khách Hàng Mới`;
            document.getElementById("customerEditId").value = "";
            document.getElementById("formCustomer").reset();
            document.getElementById("custAccountFields").style.display = "block";
            modalCust.classList.add("active");
        });
    }
    if (btnCloseCust) btnCloseCust.addEventListener("click", () => modalCust.classList.remove("active"));
    if (btnCancelCust) btnCancelCust.addEventListener("click", () => modalCust.classList.remove("active"));

    const formCust = document.getElementById("formCustomer");
    if (formCust) formCust.addEventListener("submit", handleCustomerFormSubmit);

    // ── Xử lý Modal Tài Xế ──
    const btnOpenDriver = document.getElementById("btnOpenCreateDriverModal");
    const modalDriver = document.getElementById("modalDriver");
    const btnCloseDriver = document.getElementById("btnCloseDriverModal");
    const btnCancelDriver = document.getElementById("btnCancelDriverModal");

    if (btnOpenDriver) {
        btnOpenDriver.addEventListener("click", () => {
            document.getElementById("modalDriverTitle").innerHTML = `<i class="fa-solid fa-id-card" style="color: #7c3aed; margin-right: 8px;"></i> Thêm Tài Xế Mới`;
            document.getElementById("driverEditId").value = "";
            document.getElementById("formDriver").reset();
            document.getElementById("driverAccountFields").style.display = "block";
            modalDriver.classList.add("active");
        });
    }
    if (btnCloseDriver) btnCloseDriver.addEventListener("click", () => modalDriver.classList.remove("active"));
    if (btnCancelDriver) btnCancelDriver.addEventListener("click", () => modalDriver.classList.remove("active"));

    const formDriver = document.getElementById("formDriver");
    if (formDriver) formDriver.addEventListener("submit", handleDriverFormSubmit);
}

function loadActiveTabTable() {
    if (currentUserTab === "customers") {
        loadCustomersTable();
    } else {
        loadDriversTable();
    }
}

// Tải số liệu thống kê Users
async function loadUserStats() {
    try {
        const res = await userApi.getUserStats();
        if (res && res.data) {
            const d = res.data;
            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.textContent = val !== undefined ? val : 0;
            };

            setVal("statTotalUsers", d.total_users);
            setVal("statTotalCustomers", d.total_customers);
            setVal("statTotalDrivers", d.total_drivers);
            setVal("statAvailableDrivers", d.available_drivers);

            setVal("badgeCustomersCount", d.total_customers);
            setVal("badgeDriversCount", d.total_drivers);
        }
    } catch (err) {
        console.error("Lỗi nạp thống kê users:", err);
    }
}

// ── Bảng Khách Hàng ──
async function loadCustomersTable() {
    const tbody = document.getElementById("customersTableBody");
    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 24px; color: var(--primary);"></i>
                <div style="margin-top: 10px;">Đang tải danh sách khách hàng...</div>
            </td>
        </tr>
    `;

    try {
        const res = await userApi.getCustomers(currentCustomerPage, 10, currentUserQuery);
        const customers = res.data || [];
        const pagination = res.pagination || { total: 0, total_pages: 1 };

        totalCustomerPages = pagination.total_pages || 1;

        if (customers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 50px 20px; color: var(--text-muted);">
                        <div style="font-size: 40px; margin-bottom: 10px;">👤</div>
                        <strong>Không tìm thấy khách hàng nào</strong>
                        <div style="font-size: 13px; margin-top: 4px;">Chưa có dữ liệu khách hàng hoặc không khớp từ khóa tìm kiếm.</div>
                    </td>
                </tr>
            `;
            updatePaginationUI(pagination, "khách hàng");
            return;
        }

        tbody.innerHTML = customers.map(c => `
            <tr>
                <td style="font-weight: 700; color: var(--text-muted);">#${c.id}</td>
                <td>
                    <div style="font-weight: 700; color: var(--text-heading);">${c.full_name}</div>
                    <div style="font-size: 12px; color: var(--text-muted);">@${c.username || "khach_hang"}</div>
                </td>
                <td>
                    <a href="tel:${c.phone}" style="font-weight: 600; color: var(--primary);">
                        <i class="fa-solid fa-phone" style="font-size: 11px;"></i> ${c.phone || "--"}
                    </a>
                </td>
                <td style="font-size: 13.5px; color: var(--text-body);">${c.email || "--"}</td>
                <td>
                    <div style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${c.address || ''}">
                        ${c.address || '<span style="color: #94a3b8; font-style: italic;">Chưa thiết lập</span>'}
                    </div>
                </td>
                <td>
                    <span class="status-tag status-confirmed">
                        <i class="fa-solid fa-box"></i> ${c.order_count || 0} đơn
                    </span>
                </td>
                <td style="text-align: right; white-space: nowrap;">
                    <!-- Sửa thông tin -->
                    <button class="btn-action-icon" title="Chỉnh sửa thông tin" onclick="openEditCustomerModal(${c.id}, '${encodeURIComponent(c.full_name)}', '${c.phone || ''}', '${encodeURIComponent(c.address || '')}')">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <!-- Xóa khách hàng -->
                    <button class="btn-action-icon" style="color: #ef4444;" title="Xóa khách hàng" onclick="handleDeleteCustomer(${c.id}, '${c.full_name}')">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `).join("");

        updatePaginationUI(pagination, "khách hàng");
    } catch (err) {
        console.error("Lỗi nạp khách hàng:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 30px; color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Không thể tải danh sách khách hàng: ${err.message}
                </td>
            </tr>
        `;
    }
}

// ── Bảng Tài Xế ──
async function loadDriversTable() {
    const tbody = document.getElementById("driversTableBody");
    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 24px; color: #7c3aed;"></i>
                <div style="margin-top: 10px;">Đang tải danh sách tài xế...</div>
            </td>
        </tr>
    `;

    try {
        const res = await userApi.getDrivers(currentDriverPage, 10, currentUserQuery);
        const drivers = res.data || [];
        const pagination = res.pagination || { total: 0, total_pages: 1 };

        totalDriverPages = pagination.total_pages || 1;

        if (drivers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 50px 20px; color: var(--text-muted);">
                        <div style="font-size: 40px; margin-bottom: 10px;">🛵</div>
                        <strong>Không tìm thấy tài xế nào</strong>
                        <div style="font-size: 13px; margin-top: 4px;">Chưa có tài xế nào trong hệ thống hoặc không khớp điều kiện tìm kiếm.</div>
                    </td>
                </tr>
            `;
            updatePaginationUI(pagination, "tài xế");
            return;
        }

        tbody.innerHTML = drivers.map(d => {
            const isAvail = d.is_available === true;
            const statusBadge = isAvail ?
                `<span class="driver-status-badge driver-available"><i class="fa-solid fa-circle-dot"></i> Sẵn sàng</span>` :
                `<span class="driver-status-badge driver-busy"><i class="fa-solid fa-clock"></i> Đang giao / Bận</span>`;

            return `
                <tr>
                    <td style="font-weight: 700; color: var(--text-muted);">#${d.id}</td>
                    <td>
                        <div style="font-weight: 700; color: var(--text-heading);">${d.full_name}</div>
                        <div style="font-size: 12px; color: var(--text-muted);">@${d.username || "tai_xe"}</div>
                    </td>
                    <td>
                        <a href="tel:${d.phone}" style="font-weight: 600; color: var(--primary);">
                            <i class="fa-solid fa-phone" style="font-size: 11px;"></i> ${d.phone || "--"}
                        </a>
                        <div style="font-size: 12px; color: var(--text-muted);">${d.email || ""}</div>
                    </td>
                    <td>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span class="vehicle-badge"><i class="fa-solid fa-truck"></i> ${d.vehicle_type || "Xe máy"}</span>
                            <strong style="font-family: monospace; font-size: 13px; color: var(--text-heading);">${d.license_plate || "--"}</strong>
                        </div>
                    </td>
                    <td>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <label class="switch" title="Chuyển trạng thái sẵn sàng">
                                <input type="checkbox" ${isAvail ? "checked" : ""} onchange="handleToggleDriverAvailability(${d.id}, this.checked)">
                                <span class="slider"></span>
                            </label>
                            ${statusBadge}
                        </div>
                    </td>
                    <td>
                        <span class="status-tag status-delivered">
                            <i class="fa-solid fa-route"></i> ${d.shipment_count || 0} chuyến
                        </span>
                    </td>
                    <td style="text-align: right; white-space: nowrap;">
                        <!-- Sửa thông tin tài xế -->
                        <button class="btn-action-icon" title="Chỉnh sửa tài xế" onclick="openEditDriverModal(${d.id}, '${encodeURIComponent(d.full_name)}', '${d.phone || ''}', '${encodeURIComponent(d.vehicle_type || '')}', '${d.license_plate || ''}', ${isAvail})">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <!-- Xóa tài xế -->
                        <button class="btn-action-icon" style="color: #ef4444;" title="Xóa tài xế" onclick="handleDeleteDriver(${d.id}, '${d.full_name}')">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        updatePaginationUI(pagination, "tài xế");
    } catch (err) {
        console.error("Lỗi nạp tài xế:", err);
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 30px; color: #ef4444;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Không thể tải danh sách tài xế: ${err.message}
                </td>
            </tr>
        `;
    }
}

function updatePaginationUI(pagination, label) {
    const info = document.getElementById("paginationInfo");
    const badge = document.getElementById("currentPageBadge");
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");

    const curPage = currentUserTab === "customers" ? currentCustomerPage : currentDriverPage;
    const totalPages = pagination.total_pages || 1;

    if (info) info.textContent = `Hiển thị ${pagination.total || 0} ${label} (Trang ${pagination.page || 1}/${totalPages})`;
    if (badge) badge.textContent = `Trang ${curPage}`;

    if (btnPrev) btnPrev.disabled = curPage <= 1;
    if (btnNext) btnNext.disabled = curPage >= totalPages;
}

// ── Customer Actions ──
window.openEditCustomerModal = function(id, encodedName, phone, encodedAddress) {
    const modal = document.getElementById("modalCustomer");
    if (!modal) return;

    document.getElementById("modalCustomerTitle").innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: var(--primary); margin-right: 8px;"></i> Chỉnh Sửa Khách Hàng`;
    document.getElementById("customerEditId").value = id;
    document.getElementById("custFullName").value = decodeURIComponent(encodedName);
    document.getElementById("custPhone").value = phone;
    document.getElementById("custAddress").value = decodeURIComponent(encodedAddress);
    document.getElementById("custAccountFields").style.display = "none";

    modal.classList.add("active");
};

async function handleCustomerFormSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitCustomer");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

    const editId = document.getElementById("customerEditId").value;
    const fullName = document.getElementById("custFullName").value.trim();
    const phone = document.getElementById("custPhone").value.trim();
    const address = document.getElementById("custAddress").value.trim();

    try {
        if (editId) {
            await userApi.updateCustomer(editId, { full_name: fullName, phone, address });
            if (typeof showToast === "function") showToast("Cập nhật thông tin khách hàng thành công!", "success");
        } else {
            const email = document.getElementById("custEmail").value.trim();
            const username = document.getElementById("custUsername").value.trim();
            await userApi.createCustomer({ full_name: fullName, phone, address, email, username });
            if (typeof showToast === "function") showToast("Thêm khách hàng mới thành công!", "success");
        }

        document.getElementById("modalCustomer").classList.remove("active");
        loadUserStats();
        loadCustomersTable();
    } catch (err) {
        console.error("Lỗi lưu khách hàng:", err);
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi lưu khách hàng", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-check"></i> Lưu Thông Tin`;
    }
}

window.handleDeleteCustomer = async function(id, name) {
    if (!confirm(`Bạn có chắc chắn muốn xóa khách hàng "${name}" không?`)) return;

    try {
        await userApi.deleteCustomer(id);
        if (typeof showToast === "function") showToast(`Đã xóa khách hàng "${name}" thành công`, "success");
        loadUserStats();
        loadCustomersTable();
    } catch (err) {
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi xóa khách hàng", "error");
    }
};

// ── Driver Actions ──
window.openEditDriverModal = function(id, encodedName, phone, encodedVeh, plate, isAvail) {
    const modal = document.getElementById("modalDriver");
    if (!modal) return;

    document.getElementById("modalDriverTitle").innerHTML = `<i class="fa-solid fa-pen-to-square" style="color: #7c3aed; margin-right: 8px;"></i> Chỉnh Sửa Tài Xế`;
    document.getElementById("driverEditId").value = id;
    document.getElementById("driverFullName").value = decodeURIComponent(encodedName);
    document.getElementById("driverPhone").value = phone;
    document.getElementById("driverVehicleType").value = decodeURIComponent(encodedVeh) || "Xe máy chở hàng";
    document.getElementById("driverLicensePlate").value = plate;
    document.getElementById("driverIsAvailable").value = isAvail ? "true" : "false";
    document.getElementById("driverAccountFields").style.display = "none";

    modal.classList.add("active");
};

async function handleDriverFormSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnSubmitDriver");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...`;

    const editId = document.getElementById("driverEditId").value;
    const fullName = document.getElementById("driverFullName").value.trim();
    const phone = document.getElementById("driverPhone").value.trim();
    const vehicleType = document.getElementById("driverVehicleType").value;
    const licensePlate = document.getElementById("driverLicensePlate").value.trim();
    const isAvailable = document.getElementById("driverIsAvailable").value === "true";

    try {
        if (editId) {
            await userApi.updateDriver(editId, {
                full_name: fullName,
                phone,
                vehicle_type: vehicleType,
                license_plate: licensePlate,
                is_available: isAvailable
            });
            if (typeof showToast === "function") showToast("Cập nhật thông tin tài xế thành công!", "success");
        } else {
            const email = document.getElementById("driverEmail").value.trim();
            const username = document.getElementById("driverUsername").value.trim();
            await userApi.createDriver({
                full_name: fullName,
                phone,
                vehicle_type: vehicleType,
                license_plate: licensePlate,
                is_available: isAvailable,
                email,
                username
            });
            if (typeof showToast === "function") showToast("Thêm tài xế mới thành công!", "success");
        }

        document.getElementById("modalDriver").classList.remove("active");
        loadUserStats();
        loadDriversTable();
    } catch (err) {
        console.error("Lỗi lưu tài xế:", err);
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi lưu tài xế", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="fa-solid fa-check"></i> Lưu Tài Xế`;
    }
}

window.handleToggleDriverAvailability = async function(id, isAvailable) {
    try {
        await userApi.toggleDriverAvailability(id, isAvailable);
        if (typeof showToast === "function") {
            const st = isAvailable ? "sẵn sàng nhận chuyến" : "tạm bận";
            showToast(`Tài xế đã chuyển sang trạng thái: ${st}`, "info");
        }
        loadUserStats();
        loadDriversTable();
    } catch (err) {
        console.error("Lỗi toggle status tài xế:", err);
        if (typeof showToast === "function") showToast(err.message || "Không thể chuyển trạng thái tài xế", "error");
        loadDriversTable();
    }
};

window.handleDeleteDriver = async function(id, name) {
    if (!confirm(`Bạn có chắc chắn muốn xóa tài xế "${name}" không?`)) return;

    try {
        await userApi.deleteDriver(id);
        if (typeof showToast === "function") showToast(`Đã xóa tài xế "${name}" thành công`, "success");
        loadUserStats();
        loadDriversTable();
    } catch (err) {
        if (typeof showToast === "function") showToast(err.message || "Lỗi khi xóa tài xế", "error");
    }
};
