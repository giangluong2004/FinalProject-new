// Helper functions
function formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString("vi-VN");
}

function formatCurrency(amount) {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

