// Validators
function isValidPhone(phone) {
    return /^(0[3|5|7|8|9])\d{8}$/.test(phone);
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isRequired(value) {
    return value !== null && value !== undefined && value.toString().trim() !== "";
}

