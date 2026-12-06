// Payments & COD Reconciliation Page Controller
let currentPayPage = 1;
let totalPayPages = 1;
let currentPayStatus = "all";
let currentPayQuery = "";

function formatPayVnd(num) {
    return Math.round(Number(num) || 0).toLocaleString("vi-VN") + " đ";
}

function escapePayHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", async () => {
    if (typeof requireAuth === "function") {
        requireAuth();
    }

    const user = typeof getUser === "function" ? getUser() : null;
    const role = (user && user.role ? user.role : "").toLowerCase();

    const pillEl = document.getElementById("payBannerPill");
    const titleEl = document.getElementById("payBannerTitle");
    const subEl = document.getElementById("payBannerSub");

    if (role === "driver") {
        if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-hand-holding-dollar"></i> <span>Thu hộ &amp; Nộp quỹ Tài xế</span>`;
        if (titleEl) titleEl.textContent = "Quản Lý Tiền Thu Hộ (COD)";
        if (subEl) subEl.textContent = "Theo dõi số tiền cần thu của người nhận cho từng chuyến giao và xác nhận thu COD với hệ thống.";
    } else if (role === "customer") {
        if (pillEl) pillEl.innerHTML = `<i class="fa-solid fa-wallet"></i> <span>Ví &amp; Đối soát Chủ hàng</span>`;
        if (titleEl) titleEl.textContent = "Thanh Toán Cước &amp; Nhận Tiền COD";
        if (subEl) subEl.textContent = "Thanh toán cước trực tuyến qua VietQR/Ví điện tử và theo dõi đối soát tiền thu hộ COD của đơn hàng.";
    }

    document.querySelectorAll("[data-pay-status]").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("[data-pay-status]").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentPayStatus = btn.dataset.payStatus || "all";
            currentPayPage = 1;
            loadPaymentsTable();
        });
    });

    const searchInput = document.getElementById("paymentSearchInput");
    let timer = null;
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                currentPayQuery = e.target.value.trim();
                currentPayPage = 1;
                loadPaymentsTable();
            }, 300);
        });
    }

    const btnRefresh = document.getElementById("btnRefreshPayments");
    if (btnRefresh) {
        btnRefresh.addEventListener("click", () => {
            loadPaymentStats();
            loadPaymentsTable();
            if (typeof showToast === "function") showToast("Đã cập nhật số liệu tài chính mới nhất", "info");
        });
    }

    const btnPrev = document.getElementById("btnPayPrevPage");
    const btnNext = document.getElementById("btnPayNextPage");
    if (btnPrev) btnPrev.addEventListener("click", () => { if (currentPayPage > 1) { currentPayPage--; loadPaymentsTable(); } });
    if (btnNext) btnNext.addEventListener("click", () => { if (currentPayPage < totalPayPages) { currentPayPage++; loadPaymentsTable(); } });

    await Promise.all([loadPaymentStats(), loadPaymentsTable()]);
});

async function loadPaymentStats() {
    try {
        const res = await paymentApi.getStats();
        if (res && res.status && res.data) {
            const s = res.data;
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt("payStatShippingRevenue", formatPayVnd(s.total_shipping_revenue));
            setTxt("payStatPaidOnline", formatPayVnd(s.paid_online_total));
            setTxt("payStatHoldingCod", formatPayVnd(s.driver_holding_cod));
            setTxt("payStatSettledCod", formatPayVnd(s.settled_cod_total));

            setTxt("payBadgeAll", s.total_transactions || 0);
            setTxt("payBadgeUnpaid", s.unpaid_count || 0);
            setTxt("payBadgePaid", s.paid_count || 0);
            setTxt("payBadgeCollected", s.cod_collected_count || 0);
            setTxt("payBadgeSettled", s.settled_count || 0);
        }
    } catch (err) {
        console.warn("Could not load payment stats:", err);
    }
}

async function loadPaymentsTable() {
    const tbody = document.getElementById("paymentsTableBody");
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:36px;color:var(--text-muted);"><i class="fa-solid fa-circle-notch fa-spin"></i> Đang tải dữ liệu...</td></tr>`;

    try {
        const res = await paymentApi.getPayments(currentPayPage, 10, currentPayStatus, "all", currentPayQuery);
        const rows = (res && res.data) || [];
        const pgn = (res && res.pagination) || { page: 1, total_pages: 1, total: rows.length };
        totalPayPages = pgn.total_pages || 1;

        document.getElementById("payPaginationInfo").textContent = `Hiển thị ${rows.length} / ${pgn.total} giao dịch (Trang ${pgn.page}/${totalPayPages})`;
        document.getElementById("payCurrentPageBadge").textContent = `Trang ${pgn.page}`;
        document.getElementById("btnPayPrevPage").disabled = pgn.page <= 1;
        document.getElementById("btnPayNextPage").disabled = pgn.page >= totalPayPages;

        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:42px;color:var(--text-muted);">Chưa có giao dịch nào phù hợp bộ lọc.</td></tr>`;
            return;
        }

        const user = typeof getUser === "function" ? getUser() : null;
        const role = (user && user.role ? user.role : "").toLowerCase();

        tbody.innerHTML = rows.map(p => {
            const payMeta = typeof getPaymentBadgeMeta === "function" ? getPaymentBadgeMeta(p.payment_status) : { label: p.payment_status, cls: "status-pending" };
            const methodLabel = p.payment_method === "bank_qr" ? "VietQR" : p.payment_method === "e_wallet" ? "Ví điện tử" : "Tiền mặt COD";
            const payerLabel = p.shipping_payer === "receiver" ? "Người nhận trả cước" : "Người gửi trả cước";
            const ost = (p.order_status || "").toLowerCase();
            const pst = (p.payment_status || "unpaid").toLowerCase();

            let actions = `<button type="button" class="btn-page" style="padding:5px 10px;" onclick="openOrderDetailModal(${p.order_id})" title="Xem đơn hàng"><i class="fa-solid fa-eye"></i></button>`;
            if ((role === "admin" || role === "customer") && ost !== "cancelled" && pst === "unpaid") {
                actions = `<button type="button" class="quick-confirm-btn" style="padding:5px 10px;" onclick="openOrderPaymentModal(${p.order_id}, '${p.payment_method === "e_wallet" ? "e_wallet" : "bank_qr"}')"><i class="fa-solid fa-qrcode"></i> Thanh toán</button> ` + actions;
            }
            if ((role === "admin" || role === "driver") && (ost === "shipping" || ost === "delivered") && pst === "unpaid") {
                actions = `<button type="button" class="quick-confirm-btn" style="padding:5px 10px;background:#059669;" onclick="handleQuickCollectCod(${p.order_id})"><i class="fa-solid fa-hand-holding-dollar"></i> Thu COD</button> ` + actions;
            }
            if (role === "admin" && pst === "cod_collected") {
                actions = `<button type="button" class="quick-confirm-btn" style="padding:5px 10px;background:#7c3aed;" onclick="handleQuickSettleCod(${p.order_id})"><i class="fa-solid fa-money-check-dollar"></i> Đối soát</button> ` + actions;
            }

            return `
                <tr>
                    <td>
                        <a href="/orders/${p.order_id}" class="order-code-badge" onclick="event.preventDefault();openOrderDetailModal(${p.order_id});">#${escapePayHtml(p.order_code)}</a>
                        <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${escapePayHtml(p.transaction_code)}${p.settlement_code ? " · " + escapePayHtml(p.settlement_code) : ""}</div>
                    </td>
                    <td><strong>${escapePayHtml(p.receiver_name)}</strong><br><span style="font-size:11.5px;color:var(--text-muted);">${escapePayHtml(p.receiver_phone)}</span></td>
                    <td><strong>${methodLabel}</strong><br><span style="font-size:11.5px;color:var(--text-muted);">${payerLabel}</span></td>
                    <td><strong style="color:var(--primary);">${formatPayVnd(p.shipping_fee)}</strong></td>
                    <td><strong>${formatPayVnd(p.cod_amount)}</strong></td>
                    <td><strong style="color:#ea580c;">${formatPayVnd(p.driver_collect_amount)}</strong></td>
                    <td><strong style="color:#059669;">${formatPayVnd(p.net_cod_return)}</strong></td>
                    <td><span class="status-tag ${payMeta.cls}">${escapePayHtml(payMeta.label)}</span></td>
                    <td style="text-align:right;white-space:nowrap;">${actions}</td>
                </tr>
            `;
        }).join("");
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:#ef4444;">Lỗi tải dữ liệu: ${escapePayHtml(err.message)}</td></tr>`;
    }
}

window.handleQuickCollectCod = async function (orderId) {
    try {
        await paymentApi.collectCod(orderId);
        if (typeof showToast === "function") showToast("Đã xác nhận tài xế thu tiền thành công!", "success");
        await Promise.all([loadPaymentStats(), loadPaymentsTable()]);
    } catch (err) {
        if (typeof showToast === "function") showToast(err.message || "Không thể xác nhận thu tiền", "error");
    }
};

window.handleQuickSettleCod = async function (orderId) {
    try {
        await paymentApi.settleCod(orderId);
        if (typeof showToast === "function") showToast("Đối soát & hoàn trả COD thành công!", "success");
        await Promise.all([loadPaymentStats(), loadPaymentsTable()]);
    } catch (err) {
        if (typeof showToast === "function") showToast(err.message || "Không thể đối soát COD", "error");
    }
};
