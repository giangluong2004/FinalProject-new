// Auth API Client
const authApi = {
    async login(username, password) {
        return httpPost(`${API.AUTH}/login`, { username, password });
    },

    async register(userData) {
        return httpPost(`${API.AUTH}/register`, userData);
    },

    async getMe() {
        return httpGet(`${API.AUTH}/me`);
    },

    async updateProfile(data) {
        return httpPut(`${API.AUTH}/me`, data);
    },

    async changePassword(currentPassword, newPassword) {
        return httpPost(`${API.AUTH}/change-password`, {
            current_password: currentPassword,
            new_password: newPassword
        });
    }
};

// Aliases
async function login(username, password) {
    return authApi.login(username, password);
}

async function register(data) {
    return authApi.register(data);
}

async function updateProfile(data) {
    return authApi.updateProfile(data);
}

async function changePassword(currentPassword, newPassword) {
    return authApi.changePassword(currentPassword, newPassword);
}
