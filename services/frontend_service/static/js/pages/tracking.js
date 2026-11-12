// Tracking Page Controller
let currentTrackingCode = "";

document.addEventListener("DOMContentLoaded", () => {
    // 1. Điền thông tin User vào Sidebar nếu có đăng nhập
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
        let badgeClass = "status-shipping";
        if (st === "waiting") badgeClass = "status-pending";
        else if (st === "in_transit") badgeClass = "status-confirmed";
        else if (st === "completed") badgeClass = "status-delivered";

        resStatusBadge.className = `status-tag ${badgeClass}`;
        resStatusBadge.innerHTML = `<i class="fa-solid fa-circle-dot"></i> ${data.status_label || "Đang xử lý"}`;
    }

    if (resStatusLabel) {
        resStatusLabel.textContent = data.status_label || "Đang xử lý";
    }

    // Stepper 5 bước
    renderStepper(data.current_step || 1);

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

    // Quick Checkpoint
    const quickShipmentId = document.getElementById("quickShipmentId");
    const quickSection = document.getElementById("quickCheckpointSection");
    if (shipment.id && quickShipmentId) {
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
                    <div class="timeline-location">${item.location}</div>
                    <div class="timeline-note">${item.note || "Đã ghi nhận mốc hành trình"}</div>
                </div>
            </div>
        `;
    }).join("");
}
