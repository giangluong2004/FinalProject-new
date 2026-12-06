// Tracking Page Controller (with Leaflet Route Map & QR Code)
let currentTrackingCode = "";
let networkOverviewMap = null;
let trackingRouteMap = null;

const WAREHOUSE_COORDS = {
    1: { name: "Kho Tổng Tân Bình - TP.HCM", coords: [10.8015, 106.6520] },
    2: { name: "Kho Trung Tâm Long Biên - Hà Nội", coords: [21.0456, 105.8936] },
    3: { name: "Kho Trung Chuyển Hải Châu - Đà Nẵng", coords: [16.0544, 108.2022] },
};

const VN_CITY_COORDS = [
    { keys: ["long bien", "ha noi", "hanoi", "cau giay", "hoan kiem", "dong da", "thanh xuan", "hoang mai"], name: "Hà Nội", coords: [21.0285, 105.8542] },
    { keys: ["tan binh", "tp.hcm", "tphcm", "ho chi minh", "sai gon", "saigon", "quan 1", "quan 3", "quan 5", "quan 6", "quan 7", "thu duc", "binh thanh", "pham van chi"], name: "TP. Hồ Chí Minh", coords: [10.7769, 106.7009] },
    { keys: ["hai chau", "da nang", "danang", "son tra", "thanh khe"], name: "Đà Nẵng", coords: [16.0544, 108.2022] },
    { keys: ["hai phong", "haiphong"], name: "Hải Phòng", coords: [20.8449, 106.6881] },
    { keys: ["can tho", "cantho"], name: "Cần Thơ", coords: [10.0452, 105.7469] },
    { keys: ["hue", "thua thien"], name: "TP. Huế", coords: [16.4637, 107.5909] },
    { keys: ["nha trang", "khanh hoa"], name: "Nha Trang", coords: [12.2388, 109.1967] },
    { keys: ["binh duong", "thu dau mot"], name: "Bình Dương", coords: [10.9804, 106.6519] },
    { keys: ["bien hoa", "dong nai"], name: "Đồng Nai", coords: [10.9574, 106.8427] },
    { keys: ["vung tau", "ba ria"], name: "Vũng Tàu", coords: [10.3460, 107.0843] },
    { keys: ["vinh", "nghe an"], name: "TP. Vinh", coords: [18.6796, 105.6813] },
    { keys: ["thanh hoa"], name: "Thanh Hóa", coords: [19.8067, 105.7852] },
    { keys: ["bac ninh"], name: "Bắc Ninh", coords: [21.1861, 106.0763] },
    { keys: ["quy nhon", "binh dinh"], name: "Quy Nhơn", coords: [13.7830, 109.2197] },
    { keys: ["da lat", "lam dong"], name: "Đà Lạt", coords: [11.9404, 108.4583] },
];

function normalizeText(str) {
    return (str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function matchVietnamLocation(text) {
    const norm = normalizeText(text);
    if (!norm) return null;
    for (const entry of VN_CITY_COORDS) {
        if (entry.keys.some(k => norm.includes(k))) {
            return { name: entry.name, coords: [...entry.coords] };
        }
    }
    return null;
}

function applyTrackingSidebarPermissions() {
    const loggedIn = typeof isLoggedIn === "function" && isLoggedIn();
    const user = typeof getUser === "function" ? getUser() : null;
    const sidebarNav = document.querySelector(".sidebar-nav");
    const logoutBtn = document.getElementById("logoutBtnSidebar");

    if (!loggedIn || !user) {
        if (sidebarNav) {
            sidebarNav.innerHTML = `
                <div class="nav-section-title">Tra cứu công khai</div>
                <ul class="nav-menu">
                    <li>
                        <a href="/" class="nav-link">
                            <i class="fa-solid fa-house"></i>
                            <span>Trang chủ</span>
                        </a>
                    </li>
                    <li>
                        <a href="/tracking" class="nav-link active">
                            <i class="fa-solid fa-location-crosshairs"></i>
                            <span>Tra cứu lộ trình</span>
                        </a>
                    </li>
                </ul>
                <div class="nav-section-title">Tài khoản</div>
                <ul class="nav-menu">
                    <li>
                        <a href="/login" class="nav-link">
                            <i class="fa-solid fa-right-to-bracket"></i>
                            <span>Đăng nhập</span>
                        </a>
                    </li>
                    <li>
                        <a href="/register" class="nav-link">
                            <i class="fa-solid fa-user-plus"></i>
                            <span>Đăng ký mới</span>
                        </a>
                    </li>
                </ul>
            `;
        }
        if (logoutBtn) logoutBtn.style.display = "none";
        const headerActions = document.querySelector(".top-header .header-actions");
        if (headerActions) {
            headerActions.innerHTML = `
                <a href="/" class="panel-action-btn"><i class="fa-solid fa-house"></i> Trang chủ</a>
                <a href="/login" class="panel-action-btn" style="color: var(--primary); font-weight: 700;"><i class="fa-solid fa-right-to-bracket"></i> Đăng nhập</a>
            `;
        }
        return;
    }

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

document.addEventListener("DOMContentLoaded", () => {
    // 1. Áp dụng phân quyền Sidebar & User Info theo trạng thái đăng nhập / vai trò
    applyTrackingSidebarPermissions();

    // Nút đăng xuất sidebar
    const logoutBtn = document.getElementById("logoutBtnSidebar");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            if (typeof showToast === "function") showToast("Đã đăng xuất tài khoản", "info");
            setTimeout(() => logout(), 300);
        });
    }

    // 1.5 Khởi tạo bản đồ mạng lưới kho bãi mặc định
    initNetworkOverviewMap();

    // 2. Xử lý Search Form
    const searchForm = document.getElementById("trackingSearchForm");
    const codeInput = document.getElementById("trackingCodeInput");

    if (searchForm) {
        searchForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const code = codeInput.value.trim();
            if (code) {
                performTrackingSearch(code);
            }
        });
    }

    // 3. Sao chép mã
    const btnCopy = document.getElementById("btnCopyTrackingCode");
    if (btnCopy) {
        btnCopy.addEventListener("click", () => {
            if (currentTrackingCode) {
                navigator.clipboard.writeText(currentTrackingCode).then(() => {
                    if (typeof showToast === "function") showToast(`Đã sao chép mã: ${currentTrackingCode}`, "success");
                }).catch(() => {
                    if (typeof showToast === "function") showToast(`Mã: ${currentTrackingCode}`, "info");
                });
            }
        });
    }

    // 4. Quick Checkpoint Form toggle
    const btnToggleQuick = document.getElementById("btnToggleQuickCheckpoint");
    const formQuick = document.getElementById("formQuickCheckpoint");
    const btnCancelQuick = document.getElementById("btnCancelQuickCheckpoint");

    if (btnToggleQuick && formQuick) {
        btnToggleQuick.addEventListener("click", () => {
            const isHidden = formQuick.style.display === "none";
            formQuick.style.display = isHidden ? "block" : "none";
            btnToggleQuick.style.display = isHidden ? "none" : "flex";
        });
    }
    if (btnCancelQuick && formQuick) {
        btnCancelQuick.addEventListener("click", () => {
            formQuick.style.display = "none";
            if (btnToggleQuick) btnToggleQuick.style.display = "flex";
        });
    }

    if (formQuick) {
        formQuick.addEventListener("submit", async (e) => {
            e.preventDefault();
            const shipmentId = document.getElementById("quickShipmentId").value;
            const location = document.getElementById("quickLocationInput").value.trim();
            const note = document.getElementById("quickNoteInput").value.trim();

            if (!shipmentId || !location) return;

            try {
                await shippingApi.addTracking({
                    shipment_id: parseInt(shipmentId),
                    location: location,
                    note: note || "Cập nhật vị trí bưu cục"
                });

                if (typeof showToast === "function") showToast("Đã bổ sung mốc hành trình thành công!", "success");
                formQuick.reset();
                formQuick.style.display = "none";
                if (btnToggleQuick) btnToggleQuick.style.display = "flex";

                // Tải lại lộ trình
                performTrackingSearch(currentTrackingCode);
            } catch (err) {
                if (typeof showToast === "function") showToast(err.message || "Lỗi cập nhật mốc", "error");
            }
        });
    }

    // 5. Kiểm tra query param '?code=...' trên URL để tự động tra cứu
    const urlParams = new URLSearchParams(window.location.search);
    const paramCode = urlParams.get("code");
    if (paramCode && paramCode.trim()) {
        const cleanCode = paramCode.trim();
        codeInput.value = cleanCode;
        performTrackingSearch(cleanCode);
    }
});

// Thực hiện gọi API tra cứu
async function performTrackingSearch(code) {
    const loadingEl = document.getElementById("trackingLoading");
    const initialEl = document.getElementById("trackingInitialState");
    const errorEl = document.getElementById("trackingErrorState");
    const resultEl = document.getElementById("trackingResultContainer");
    const errorText = document.getElementById("trackingErrorText");

    currentTrackingCode = code;

    // Reset hiển thị
    if (initialEl) initialEl.style.display = "none";
    if (errorEl) errorEl.style.display = "none";
    if (resultEl) resultEl.style.display = "none";
    if (loadingEl) loadingEl.style.display = "block";

    try {
        const res = await shippingApi.trackOrder(code);
        const data = res.data;

        if (!data) {
            throw new Error("Không tìm thấy dữ liệu vận chuyển.");
        }

        if (loadingEl) loadingEl.style.display = "none";
        if (resultEl) resultEl.style.display = "block";

        renderTrackingDetails(data);
    } catch (err) {
        console.error("Lỗi tra cứu tracking:", err);
        if (loadingEl) loadingEl.style.display = "none";
        if (errorEl) {
            errorEl.style.display = "block";
            if (errorText) errorText.textContent = err.message || `Không tìm thấy thông tin lộ trình cho mã '${code}'`;
        }
    }
}

// Render dữ liệu lộ trình lên giao diện
function renderTrackingDetails(data) {
    const order = data.order || {};
    const shipment = data.shipment || {};
    const driver = data.driver || null;
    const route = data.route || null;
    const timeline = data.timeline || [];

    // Header Summary
    const orderCode = order.order_code || "Chưa có mã đơn";
    const shipmentCode = shipment.shipment_code || "Chưa tạo chuyến";

    const resOrderCode = document.getElementById("resOrderCode");
    const resShipmentBadge = document.getElementById("resShipmentCodeBadge");
    const resStatusBadge = document.getElementById("resStatusBadge");
    const resStatusLabel = document.getElementById("resStatusLabel");

    if (resOrderCode) resOrderCode.textContent = `#${orderCode}`;
    if (resShipmentBadge) {
        resShipmentBadge.textContent = shipment.shipment_code ? `Mã chuyến: ${shipment.shipment_code}` : "Chờ phân chuyến";
    }

    if (resStatusBadge) {
        const st = (data.current_status || "waiting").toLowerCase();
        const badgeMap = {
            waiting: "badge-waiting",
            pending: "badge-waiting",
            confirmed: "badge-in_transit",
            in_transit: "badge-in_transit",
            at_warehouse: "badge-at_warehouse",
            delivering: "badge-delivering",
            completed: "badge-completed",
            cancelled: "badge-waiting",
        };
        const badgeClass = badgeMap[st] || "badge-in_transit";
        resStatusBadge.className = `shipment-badge ${badgeClass}`;
        resStatusBadge.innerHTML = `<i class="fa-solid fa-circle-dot"></i> ${escapeHtml(data.status_label || "Đang xử lý")}`;
    }

    if (resStatusLabel) {
        resStatusLabel.textContent = data.status_label || "Đang xử lý";
    }

    // QR Code cho vận đơn
    renderTrackingQRCode(order.order_code || shipment.shipment_code || currentTrackingCode);

    // Stepper 5 bước
    renderStepper(data.current_step || 1);

    // Bản đồ lộ trình Leaflet
    renderTrackingRouteMap(data);

    // Điểm Lấy & Giao
    const resPickup = document.getElementById("resPickupAddress");
    const resReceiver = document.getElementById("resReceiverInfo");
    const resDelivery = document.getElementById("resDeliveryAddress");
    const resWeight = document.getElementById("resWeight");
    const resCost = document.getElementById("resCost");

    if (resPickup) resPickup.textContent = order.pickup_address || "Kho người gửi";
    if (resReceiver) {
        resReceiver.textContent = `${order.receiver_name || "Người nhận"} - ${order.receiver_phone || ""}`;
    }
    if (resDelivery) resDelivery.textContent = order.delivery_address || "--";
    if (resWeight) resWeight.textContent = `${order.total_weight || 0} kg`;
    if (resCost) {
        resCost.textContent = `${(order.total_cost || 0).toLocaleString("vi-VN")} đ`;
    }

    // Tài xế & Tuyến đường
    const resDriverName = document.getElementById("resDriverName");
    const resDriverPhone = document.getElementById("resDriverPhone");
    const resDriverVehicle = document.getElementById("resDriverVehicle");
    const resRouteName = document.getElementById("resRouteName");
    const resRouteDetails = document.getElementById("resRouteDetails");

    if (driver) {
        if (resDriverName) resDriverName.textContent = driver.full_name;
        if (resDriverPhone) resDriverPhone.innerHTML = `<i class="fa-solid fa-phone"></i> ${driver.phone}`;
        if (resDriverVehicle) {
            resDriverVehicle.textContent = `${driver.vehicle_type || "Phương tiện"} [${driver.license_plate || "Chưa có biển số"}]`;
        }
    } else {
        if (resDriverName) resDriverName.textContent = "Chưa gán tài xế nhận chuyến";
        if (resDriverPhone) resDriverPhone.textContent = "Hệ thống sẽ điều phối tài xế gần nhất";
        if (resDriverVehicle) resDriverVehicle.textContent = "";
    }

    if (route) {
        if (resRouteName) resRouteName.textContent = route.name;
        if (resRouteDetails) {
            resRouteDetails.textContent = `Khoảng cách: ${route.distance || "--"} km • Ước tính: ${route.estimated_hours || "--"} giờ`;
        }
    } else {
        if (resRouteName) resRouteName.textContent = "Lộ trình tiêu chuẩn nội thành/liên tỉnh";
        if (resRouteDetails) resRouteDetails.textContent = "Theo mạng lưới bưu cục chuyển phát nhanh";
    }

    // Quick Checkpoint (chỉ hiện cho Admin hoặc Driver khi đã có chuyến hàng)
    const quickShipmentId = document.getElementById("quickShipmentId");
    const quickSection = document.getElementById("quickCheckpointSection");
    const currentUser = typeof getUser === "function" ? getUser() : null;
    const currentRole = (currentUser && currentUser.role ? currentUser.role : "").toLowerCase();
    const canAddCheckpoint = shipment.id && (currentRole === "admin" || currentRole === "driver");

    if (canAddCheckpoint && quickShipmentId) {
        quickShipmentId.value = shipment.id;
        if (quickSection) quickSection.style.display = "block";
    } else if (quickSection) {
        quickSection.style.display = "none";
    }

    // Vertical Journey Timeline
    renderTimeline(timeline, order, shipment);
}

// Cập nhật Stepper 5 bước
function renderStepper(step) {
    const steps = [1, 2, 3, 4, 5];
    const progressBar = document.getElementById("stepperProgressBar");

    // Tỉ lệ % tương ứng
    const widthMap = { 0: "0%", 1: "10%", 2: "32%", 3: "55%", 4: "78%", 5: "100%" };
    if (progressBar) {
        progressBar.style.width = widthMap[step] || "10%";
    }

    steps.forEach(s => {
        const stepEl = document.getElementById(`step${s}`);
        if (!stepEl) return;

        stepEl.classList.remove("completed", "active");
        if (s < step) {
            stepEl.classList.add("completed");
        } else if (s === step) {
            stepEl.classList.add("active");
        }
    });
}

// Render danh sách mốc thời gian dọc (Vertical Timeline)
function renderTimeline(timeline, order, shipment) {
    const listEl = document.getElementById("trackingTimelineList");
    const badgeEl = document.getElementById("timelineCountBadge");

    if (!listEl) return;

    if (!timeline || timeline.length === 0) {
        listEl.innerHTML = `
            <div class="timeline-item active">
                <div class="timeline-item-dot"><i class="fa-solid fa-check"></i></div>
                <div class="timeline-content-card">
                    <div class="timeline-time"><i class="fa-solid fa-clock"></i> Vừa cập nhật</div>
                    <div class="timeline-location">Hệ thống Tiếp Nhận Vận Đơn</div>
                    <div class="timeline-note">Đơn hàng đã được khởi tạo thành công trên hệ thống và đang chờ điều phối.</div>
                </div>
            </div>
        `;
        if (badgeEl) badgeEl.textContent = "1 mốc tiếp nhận";
        return;
    }

    if (badgeEl) badgeEl.textContent = `${timeline.length} mốc hành trình`;

    listEl.innerHTML = timeline.map((item, idx) => {
        const isLatest = idx === 0;
        const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleString("vi-VN", {
            day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit"
        }) : "--";

        return `
            <div class="timeline-item ${isLatest ? 'active' : ''}">
                <div class="timeline-item-dot">
                    <i class="fa-solid ${isLatest ? 'fa-location-dot' : 'fa-check'}"></i>
                </div>
                <div class="timeline-content-card">
                    <div class="timeline-time">
                        <i class="fa-solid fa-clock"></i> ${timeStr}
                        ${isLatest ? '<span style="background: #eff6ff; color: #2563eb; font-size: 11px; padding: 2px 6px; border-radius: 4px; margin-left: 8px; font-weight: 700;">Mới nhất</span>' : ''}
                    </div>
                    <div class="timeline-location">${escapeHtml(item.location)}</div>
                    <div class="timeline-note">${escapeHtml(item.note || "Đã ghi nhận mốc hành trình")}</div>
                </div>
            </div>
        `;
    }).join("");
}

// ── Render QR Code vận đơn ──
function renderTrackingQRCode(code) {
    const qrContainer = document.getElementById("trackingQrCode");
    if (!qrContainer || !code) return;

    qrContainer.innerHTML = "";
    const trackingUrl = `${window.location.origin}/tracking?code=${encodeURIComponent(code)}`;

    if (typeof QRCode === "function") {
        new QRCode(qrContainer, {
            text: trackingUrl,
            width: 68,
            height: 68,
            colorDark: "#0f172a",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M,
        });
    } else {
        qrContainer.innerHTML = `<span style="font-size: 10px; font-weight: 700; color: #334155;">${escapeHtml(code)}</span>`;
    }
}

// ── Bản đồ mạng lưới 3 kho trung chuyển (Initial State) ──
function initNetworkOverviewMap() {
    const mapEl = document.getElementById("networkOverviewMap");
    if (!mapEl || typeof L === "undefined") return;

    if (networkOverviewMap) {
        networkOverviewMap.remove();
    }

    networkOverviewMap = L.map("networkOverviewMap", {
        scrollWheelZoom: false,
    }).setView([16.2, 106.8], 5);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 18,
    }).addTo(networkOverviewMap);

    const hcm = WAREHOUSE_COORDS[1];
    const hn = WAREHOUSE_COORDS[2];
    const dn = WAREHOUSE_COORDS[3];

    // Vẽ đường nối 3 kho trục Bắc - Trung - Nam
    L.polyline([hn.coords, dn.coords, hcm.coords], {
        color: "#2563eb",
        weight: 3,
        opacity: 0.75,
        dashArray: "8, 6",
    }).addTo(networkOverviewMap);

    [hn, dn, hcm].forEach((wh) => {
        const icon = L.divIcon({
            className: "",
            html: `<div class="map-pin-badge map-pin-origin"><i class="fa-solid fa-warehouse"></i></div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
        });
        L.marker(wh.coords, { icon })
            .addTo(networkOverviewMap)
            .bindPopup(`<strong>${escapeHtml(wh.name)}</strong><br><span style="font-size:12px;color:#475569;">Trung tâm khai thác &amp; phân phối</span>`);
    });
}

// ── Bản đồ lộ trình trực quan theo đơn hàng / chuyến hàng ──
function renderTrackingRouteMap(data) {
    const mapEl = document.getElementById("trackingRouteMap");
    const summaryEl = document.getElementById("mapRouteSummaryText");
    if (!mapEl || typeof L === "undefined") return;

    if (trackingRouteMap) {
        trackingRouteMap.remove();
        trackingRouteMap = null;
    }

    const order = data.order || {};
    const shipment = data.shipment || {};
    const route = shipment.route || data.route || null;
    const driver = data.driver || shipment.driver || null;
    const timeline = Array.isArray(data.timeline) ? [...data.timeline].reverse() : []; // Cũ -> mới
    const step = typeof data.current_step === "number" ? data.current_step : 1;

    // 1. Xác định tọa độ điểm đi & điểm đến
    let originLoc = (route && route.from_warehouse_id && WAREHOUSE_COORDS[route.from_warehouse_id])
        ? { ...WAREHOUSE_COORDS[route.from_warehouse_id], coords: [...WAREHOUSE_COORDS[route.from_warehouse_id].coords] }
        : matchVietnamLocation(order.pickup_address) || { name: "Điểm lấy hàng (Hà Nội)", coords: [21.0285, 105.8542] };

    let destLoc = (route && route.to_warehouse_id && WAREHOUSE_COORDS[route.to_warehouse_id])
        ? { ...WAREHOUSE_COORDS[route.to_warehouse_id], coords: [...WAREHOUSE_COORDS[route.to_warehouse_id].coords] }
        : matchVietnamLocation(order.delivery_address) || { name: "Điểm giao hàng (TP.HCM)", coords: [10.7769, 106.7009] };

    // Nếu tuyến nội thành (trùng tọa độ), tách nhẹ 2 điểm để vẽ đường trực quan
    const samePoint = Math.abs(originLoc.coords[0] - destLoc.coords[0]) < 0.01 &&
                      Math.abs(originLoc.coords[1] - destLoc.coords[1]) < 0.01;
    if (samePoint) {
        originLoc.coords = [originLoc.coords[0] + 0.025, originLoc.coords[1] - 0.028];
        destLoc.coords = [destLoc.coords[0] - 0.025, destLoc.coords[1] + 0.028];
    }

    if (summaryEl) {
        const routeTitle = route && route.name ? route.name : `${originLoc.name} → ${destLoc.name}`;
        summaryEl.textContent = `${routeTitle} • ${data.status_label || "Đang xử lý"}`;
    }

    trackingRouteMap = L.map("trackingRouteMap", { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 18,
    }).addTo(trackingRouteMap);

    // 2. Xác định tọa độ các mốc checkpoint
    const checkpointPoints = timeline.map((item, idx) => {
        const matched = matchVietnamLocation(item.location);
        let coords;
        if (matched && !samePoint) {
            coords = matched.coords;
        } else {
            const ratio = (idx + 1) / (timeline.length + 1);
            coords = [
                originLoc.coords[0] + (destLoc.coords[0] - originLoc.coords[0]) * ratio,
                originLoc.coords[1] + (destLoc.coords[1] - originLoc.coords[1]) * ratio,
            ];
        }
        return { item, coords };
    });

    // Tập hợp điểm toàn tuyến: Origin -> Checkpoints -> Destination
    const fullPath = [originLoc.coords, ...checkpointPoints.map(cp => cp.coords), destLoc.coords];

    // Vẽ toàn bộ tuyến dự kiến (nét đứt)
    L.polyline(fullPath, {
        color: "#94a3b8",
        weight: 4,
        opacity: 0.75,
        dashArray: "8, 8",
    }).addTo(trackingRouteMap);

    // Tính vị trí xe hiện tại theo step (0..5)
    const progressByStep = { 0: 0, 1: 0.06, 2: 0.25, 3: 0.58, 4: 0.85, 5: 1.0 };
    const progress = progressByStep[step] !== undefined ? progressByStep[step] : 0.15;

    let truckCoords;
    let completedPath;

    if (checkpointPoints.length > 0 && step >= 2 && step < 5) {
        const lastCp = checkpointPoints[checkpointPoints.length - 1];
        truckCoords = lastCp.coords;
        completedPath = [originLoc.coords, ...checkpointPoints.map(cp => cp.coords)];
    } else {
        truckCoords = [
            originLoc.coords[0] + (destLoc.coords[0] - originLoc.coords[0]) * progress,
            originLoc.coords[1] + (destLoc.coords[1] - originLoc.coords[1]) * progress,
        ];
        completedPath = step >= 5 ? fullPath : [originLoc.coords, truckCoords];
    }

    // Vẽ chặng đã hoàn thành (nét liền xanh)
    L.polyline(completedPath, {
        color: "#2563eb",
        weight: 5,
        opacity: 0.9,
    }).addTo(trackingRouteMap);

    // Marker Điểm lấy hàng
    const originIcon = L.divIcon({
        className: "",
        html: `<div class="map-pin-badge map-pin-origin"><i class="fa-solid fa-warehouse"></i></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
    });
    L.marker(originLoc.coords, { icon: originIcon })
        .addTo(trackingRouteMap)
        .bindPopup(`<strong>Điểm lấy hàng</strong><br>${escapeHtml(order.pickup_address || originLoc.name)}`);

    // Marker Điểm giao hàng
    const destIcon = L.divIcon({
        className: "",
        html: `<div class="map-pin-badge map-pin-dest"><i class="fa-solid fa-flag-checkered"></i></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
    });
    L.marker(destLoc.coords, { icon: destIcon })
        .addTo(trackingRouteMap)
        .bindPopup(`<strong>Điểm giao hàng</strong><br>${escapeHtml(order.delivery_address || destLoc.name)}`);

    // Marker các mốc kiểm tra
    checkpointPoints.forEach((cp, index) => {
        const cpIcon = L.divIcon({
            className: "",
            html: `<div class="map-pin-badge map-pin-checkpoint">${index + 1}</div>`,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
        });
        const timeStr = cp.item.timestamp ? new Date(cp.item.timestamp).toLocaleString("vi-VN") : "";
        L.marker(cp.coords, { icon: cpIcon })
            .addTo(trackingRouteMap)
            .bindPopup(`<strong>Mốc #${index + 1}: ${escapeHtml(cp.item.location)}</strong><br>${escapeHtml(cp.item.note || "")}<br><small style="color:#64748b;">${escapeHtml(timeStr)}</small>`);
    });

    // Marker xe tải hiện tại (nếu chưa hủy)
    if (step > 0) {
        const truckIcon = L.divIcon({
            className: "",
            html: `<div class="map-pin-truck"><i class="fa-solid fa-truck-fast"></i></div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
        });
        const driverLine = driver ? `<br>Tài xế: <strong>${escapeHtml(driver.full_name)}</strong> (${escapeHtml(driver.license_plate || "N/A")})` : "";
        L.marker(truckCoords, { icon: truckIcon, zIndexOffset: 500 })
            .addTo(trackingRouteMap)
            .bindPopup(`<strong>Vị trí hiện tại</strong><br>${escapeHtml(data.status_label || "")}${driverLine}`);
    }

    // Tự động căn khung nhìn chứa toàn bộ lộ trình
    const bounds = L.latLngBounds(fullPath);
    trackingRouteMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
    setTimeout(() => {
        if (trackingRouteMap) {
            trackingRouteMap.invalidateSize();
            trackingRouteMap.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
        }
    }, 150);
}
