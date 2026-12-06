// Payment & COD Reconciliation API Client
const paymentApi = {
    async getStats() {
        return httpGet(`${API.PAYMENTS}/stats`);
    },

    async getPayments(page = 1, size = 10, status = "all", method = "all", q = "") {
        let url = `${API.PAYMENTS}?page=${page}&size=${size}`;
        if (status && status !== "all") {
            url += `&status=${encodeURIComponent(status)}`;
        }
        if (method && method !== "all") {
            url += `&method=${encodeURIComponent(method)}`;
        }
        if (q && q.trim()) {
            url += `&q=${encodeURIComponent(q.trim())}`;
        }
        return httpGet(url);
    },

    async getPaymentByOrder(orderId) {
        return httpGet(`${API.PAYMENTS}/order/${orderId}`);
    },

    async payOrder(orderId, paymentMethod = "bank_qr", note = "") {
        return httpPost(`${API.PAYMENTS}/pay`, {
            order_id: orderId,
            payment_method: paymentMethod,
            note: note || null,
        });
    },

    async collectCod(orderId, collectedAmount = null, note = "") {
        return httpPost(`${API.PAYMENTS}/${orderId}/collect-cod`, {
            collected_amount: collectedAmount,
            note: note || null,
        });
    },

    async settleCod(orderId, note = "") {
        return httpPost(`${API.PAYMENTS}/${orderId}/settle`, {
            note: note || null,
        });
    }
};
