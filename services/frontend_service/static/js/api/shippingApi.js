// Shipping API Client
const shippingApi = {
    async getShipments(page = 1, size = 10, status = "all", q = "") {
        let url = `${API.SHIPPING}/shipments?page=${page}&size=${size}`;
        if (status && status !== "all") {
            url += `&status=${encodeURIComponent(status)}`;
        }
        if (q && q.trim()) {
            url += `&q=${encodeURIComponent(q.trim())}`;
        }
        return httpGet(url);
    },

    async getShippingStats() {
        return httpGet(`${API.SHIPPING}/shipments/stats`);
    },

    async getUnassignedOrders() {
        return httpGet(`${API.SHIPPING}/shipments/unassigned-orders`);
    },

    async getShipment(id) {
        return httpGet(`${API.SHIPPING}/shipments/${id}`);
    },

    async createShipment(data) {
        return httpPost(`${API.SHIPPING}/shipments`, data);
    },

    async assignShipment(id, data) {
        return httpPut(`${API.SHIPPING}/shipments/${id}/assign`, data);
    },

    async updateShipmentStatus(id, data) {
        return httpPut(`${API.SHIPPING}/shipments/${id}/status`, data);
    },

    async getRoutes() {
        return httpGet(`${API.SHIPPING}/routes`);
    },

    async getWarehouses() {
        return httpGet(`${API.SHIPPING}/warehouses`);
    },

    async getDrivers() {
        return httpGet(`${API.SHIPPING}/drivers`);
    },

    async trackOrder(code) {
        return httpGet(`${API.SHIPPING}/tracking/${encodeURIComponent(code)}`);
    },

    async addTracking(data) {
        return httpPost(`${API.SHIPPING}/tracking`, data);
    }
};

// Global aliases
async function getShipments(page, size, status, q) {
    return shippingApi.getShipments(page, size, status, q);
}

async function createShipment(data) {
    return shippingApi.createShipment(data);
}

async function trackOrder(code) {
    return shippingApi.trackOrder(code);
}

async function addTracking(data) {
    return shippingApi.addTracking(data);
}
