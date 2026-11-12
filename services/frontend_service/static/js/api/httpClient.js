// HTTP Client - Fetch wrapper with auth headers & robust error handling

function getAuthHeaders() {
    const token = localStorage.getItem("access_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
}

async function httpRequest(url, options = {}) {
    const defaultHeaders = {
        "Accept": "application/json",
        ...getAuthHeaders(),
        ...(options.headers || {})
    };

    if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)) {
        defaultHeaders["Content-Type"] = "application/json";
        options.body = JSON.stringify(options.body);
    }

    try {
        const res = await fetch(url, {
            ...options,
            headers: defaultHeaders,
        });

        let data = null;
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
            data = await res.json();
        } else {
            const text = await res.text();
            data = text ? { message: text } : {};
        }

        if (!res.ok) {
            let errorMsg = "Đã xảy ra lỗi hệ thống";
            if (data) {
                if (typeof data.detail === "string") {
                    errorMsg = data.detail;
                } else if (Array.isArray(data.detail)) {
                    errorMsg = data.detail.map(item => item.msg || item.message || JSON.stringify(item)).join(", ");
                } else if (data.message) {
                    errorMsg = data.message;
                }
            } else if (res.statusText) {
                errorMsg = res.statusText;
            }

            const error = new Error(errorMsg);
            error.status = res.status;
            error.data = data;
            throw error;
        }

        return data;
    } catch (err) {
        if (err.name === "TypeError" && err.message.includes("fetch")) {
            const networkError = new Error("Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc Gateway.");
            networkError.status = 503;
            throw networkError;
        }
        throw err;
    }
}

async function httpGet(url) {
    return httpRequest(url, { method: "GET" });
}

async function httpPost(url, data) {
    return httpRequest(url, {
        method: "POST",
        body: data,
    });
}

async function httpPut(url, data) {
    return httpRequest(url, {
        method: "PUT",
        body: data,
    });
}

async function httpDelete(url) {
    return httpRequest(url, { method: "DELETE" });
}
