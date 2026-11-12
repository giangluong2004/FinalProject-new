// Toast notification component

function showToast(message, type = "info", duration = 3500) {
    let container = document.getElementById("toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "toast-container";
        container.className = "toast-container";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    let icon = "ℹ️";
    if (type === "success") icon = "✅";
    else if (type === "error" || type === "danger") icon = "❌";
    else if (type === "warning") icon = "⚠️";

    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <div class="toast-body">${message}</div>
        <button class="toast-close" type="button" aria-label="Close">&times;</button>
    `;

    container.appendChild(toast);

    // Bắt sự kiện đóng thủ công
    const closeBtn = toast.querySelector(".toast-close");
    closeBtn.addEventListener("click", () => {
        toast.classList.add("toast-hiding");
        setTimeout(() => toast.remove(), 300);
    });

    // Tự động đóng sau duration
    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add("toast-hiding");
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
}
