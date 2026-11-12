// User API Client
const userApi = {
    async getUserStats() {
        return httpGet(`${API.USERS}/stats`);
    },

    async getCustomers(page = 1, size = 10, q = "") {
        let url = `${API.USERS}/customers?page=${page}&size=${size}`;
        if (q && q.trim()) url += `&q=${encodeURIComponent(q.trim())}`;
        return httpGet(url);
    },

    async getCustomer(id) {
        return httpGet(`${API.USERS}/customers/${id}`);
    },

    async createCustomer(data) {
        return httpPost(`${API.USERS}/customers`, data);
    },

    async updateCustomer(id, data) {
        return httpPut(`${API.USERS}/customers/${id}`, data);
    },

    async deleteCustomer(id) {
        return httpDelete(`${API.USERS}/customers/${id}`);
    },

    async getDrivers(page = 1, size = 10, q = "", is_available = null) {
        let url = `${API.USERS}/drivers?page=${page}&size=${size}`;
        if (q && q.trim()) url += `&q=${encodeURIComponent(q.trim())}`;
        if (is_available !== null && is_available !== undefined && is_available !== "") {
            url += `&is_available=${is_available}`;
        }
        return httpGet(url);
    },

    async getDriver(id) {
        return httpGet(`${API.USERS}/drivers/${id}`);
    },

    async createDriver(data) {
        return httpPost(`${API.USERS}/drivers`, data);
    },

    async updateDriver(id, data) {
        return httpPut(`${API.USERS}/drivers/${id}`, data);
    },

    async toggleDriverAvailability(id, is_available) {
        return httpPut(`${API.USERS}/drivers/${id}/availability`, { is_available });
    },

    async deleteDriver(id) {
        return httpDelete(`${API.USERS}/drivers/${id}`);
    }
};

// Compatibility Aliases
async function getCustomers(page, size, q) {
    return userApi.getCustomers(page, size, q);
}

async function getDrivers(page, size, q, is_available) {
    return userApi.getDrivers(page, size, q, is_available);
}

async function createCustomer(data) {
    return userApi.createCustomer(data);
}

async function createDriver(data) {
    return userApi.createDriver(data);
}
