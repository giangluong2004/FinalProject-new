// Order API
const orderApi = {
    async getOrders(page = 1, size = 10, status = "", q = "", customerId = null) {
        let url = `${API.ORDERS}?page=${page}&size=${size}`;
        if (status && status !== "all") {
            url += `&status=${encodeURIComponent(status)}`;
        }
        if (q && q.trim()) {
            url += `&q=${encodeURIComponent(q.trim())}`;
        }
        if (customerId) {
            url += `&customer_id=${customerId}`;
        }
        return httpGet(url);
    },

    async getOrder(id) {
        return httpGet(`${API.ORDERS}/${id}`);
    },

    async getOrderByCode(orderCode) {
        return httpGet(`${API.ORDERS}/code/${encodeURIComponent(orderCode)}`);
    },

    async getOrderStats(customerId = null) {
        let url = `${API.ORDERS}/stats`;
        if (customerId) {
            url += `?customer_id=${customerId}`;
        }
        return httpGet(url);
    },

    async createOrder(data) {
        return httpPost(API.ORDERS, data);
    },

    async cancelOrder(id) {
        return httpPost(`${API.ORDERS}/${id}/cancel`, {});
    },

    async confirmOrder(id) {
        return httpPost(`${API.ORDERS}/${id}/confirm`, {});
    },

    async updateOrder(id, data) {
        return httpPut(`${API.ORDERS}/${id}`, data);
    },

    async deleteOrder(id) {
        return httpDelete(`${API.ORDERS}/${id}`);
    }
};

// Aliases
async function getOrders(page, size) {
    return orderApi.getOrders(page, size);
}

async function getOrder(id) {
    return orderApi.getOrder(id);
}

async function createOrder(data) {
    return orderApi.createOrder(data);
}
