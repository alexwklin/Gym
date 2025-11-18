// admin-user.js

const adminForm = document.querySelector(".form-grid");

const firstNameField = document.getElementById("firstName");
const lastNameField = document.getElementById("lastName");
const emailField = document.getElementById("email");
const passwordField = document.getElementById("password");
const confirmPasswordField = document.getElementById("confirmPassword");

// Inline error spans already exist in markup
const firstNameError = firstNameField.nextElementSibling;
const lastNameError = lastNameField.nextElementSibling;
const emailError = emailField.nextElementSibling;
const passwordStrengthError = passwordField.nextElementSibling;
const passwordMatchError = confirmPasswordField.nextElementSibling;

// Flag for client-side JS: true if editing a user, false if creating
const isEditMode = adminForm?.dataset?.isEditMode === "true";

// === Validation Functions ===
/**
 * Checks if a field has a value and displays an error if empty.
 * @param {HTMLInputElement} field - The input field to check.
 * @param {HTMLElement} errorSpan - The span element where the error message will be displayed.
 * @param {string} fieldName - The human-readable name of the field for error messages.
 * @returns {boolean} - Returns true if the field is valid, false otherwise.
 */
function checkRequiredField(field, errorSpan, fieldName) {
    if (field.value.trim() === "") {
        errorSpan.textContent = `${fieldName} is required.`;
        errorSpan.style.display = "block";
        return false;
    } else {
        errorSpan.style.display = "none";
        return true;
    }
}

/**
 * Validates the email input format and displays an error if invalid.
 * @returns {boolean} - Returns true if the email is valid, false otherwise.
 */
function checkEmailFormat() {
    const email = emailField.value.trim();
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (email === "") {
        emailError.textContent = "Email is required.";
        emailError.style.display = "block";
        return false;
    } else if (!regex.test(email)) {
        emailError.textContent = "Please enter a valid email address.";
        emailError.style.display = "block";
        return false;
    }
    emailError.style.display = "none";
    return true;
}

/**
 * Validates the password strength based on defined rules.
 * Rules include minimum length, uppercase, lowercase, number, and special character.
 * @returns {boolean} - Returns true if the password is strong or valid, false otherwise.
 */
function checkPasswordStrength() {
    const password = passwordField.value.trim();

    // Add user → required
    if (!isEditMode && password === "") {
        passwordStrengthError.textContent = "Password is required.";
        passwordStrengthError.style.display = "block";
        return false;
    }

    // Edit user → blank = allowed
    if (isEditMode && password === "") {
        passwordStrengthError.style.display = "none";
        return true;
    }

    const rules = [
        /.{8,}/,
        /[A-Z]/,
        /[a-z]/,
        /\d/,
        /[!@#$%^&*(),.?":{}|<>]/
    ];

    const valid = rules.every(rule => rule.test(password));
    if (!valid) {
        passwordStrengthError.textContent =
            "Password must be at least 8 characters, with uppercase, lowercase, number, and special character.";
        passwordStrengthError.style.display = "block";
        return false;
    }

    passwordStrengthError.style.display = "none";
    return true;
}

/**
 * Validates that the confirm password matches the password field.
 * @returns {boolean} - Returns true if both passwords match or are valid in edit mode, false otherwise.
 */
function checkPasswordsMatch() {
    const password = passwordField.value.trim();
    const confirmPassword = confirmPasswordField.value.trim();

    // Add user → confirm required
    if (!isEditMode && confirmPassword === "") {
        passwordMatchError.textContent = "Please confirm your password.";
        passwordMatchError.style.display = "block";
        return false;
    }

    // Edit user → both blank = ok
    if (isEditMode && password === "" && confirmPassword === "") {
        passwordMatchError.style.display = "none";
        return true;
    }

    if (password !== confirmPassword) {
        passwordMatchError.textContent = "Passwords do not match.";
        passwordMatchError.style.display = "block";
        return false;
    }

    passwordMatchError.style.display = "none";
    return true;
}

// === Event Listeners ===
/**
 * Handles form validation on input and submit events.
 * Prevents form submission if validation fails.
 */
if (adminForm) {
    firstNameField.addEventListener("input", () =>
        checkRequiredField(firstNameField, firstNameError, "First name")
    );
    lastNameField.addEventListener("input", () =>
        checkRequiredField(lastNameField, lastNameError, "Last name")
    );
    emailField.addEventListener("input", checkEmailFormat);

    passwordField.addEventListener("input", () => {
        checkPasswordStrength();
        checkPasswordsMatch();
    });
    confirmPasswordField.addEventListener("input", checkPasswordsMatch);

    adminForm.addEventListener("submit", function (event) {
        let valid =
            checkRequiredField(firstNameField, firstNameError, "First name") &&
            checkRequiredField(lastNameField, lastNameError, "Last name") &&
            checkEmailFormat() &&
            checkPasswordStrength() &&
            checkPasswordsMatch();

        if (!valid) {
            event.preventDefault();
        }
    });
}

// === User Search Filter ===
/**
 * Filters displayed user cards in real-time based on search input.
 */
const searchBox = document.getElementById("searchBox");
if (searchBox) {
    searchBox.addEventListener("input", function () {
        const query = this.value.toLowerCase();
        document.querySelectorAll(".card").forEach(card => {
            const name = card.querySelector("h3").textContent.toLowerCase();
            const email = card.querySelector("p:nth-child(2)").textContent.toLowerCase();
            card.style.display = name.includes(query) || email.includes(query) ? "" : "none";
        });
    });
}

// === Clear button ===
/**
 * Filters displayed user cards in real-time based on search input.
 */
document.addEventListener("DOMContentLoaded", () => {
    const clearBtn = document.getElementById("clearBtn");
    clearBtn?.addEventListener("click", () => {
        window.location.href = "/admin/users";
    });
});

// === Delete Modal Logic ===

const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDelete');
const cancelDeleteBtn = document.getElementById('cancelDelete');
let formToDelete = null;

/**
 * Opens a confirmation modal before deleting a user.
 * @event click
 */
document.querySelectorAll('.card form .danger-btn').forEach(btn => {
    btn.addEventListener('click', e => {
        const actionInput = btn.closest('form').querySelector('input[name="action"]');
        if (actionInput && actionInput.value === "delete") {
            e.preventDefault();
            e.stopPropagation();
            formToDelete = btn.closest('form');
            deleteModal.style.display = 'flex';
        }
    });
});

/**
 * Confirms deletion of a user when the modal confirm button is clicked.
 */
confirmDeleteBtn.addEventListener('click', () => {
    if (formToDelete) {
        deleteModal.style.display = 'none';
        formToDelete.submit();
    }
});

/**
 * Cancels deletion and closes the modal.
 */
cancelDeleteBtn.addEventListener('click', () => {
    deleteModal.style.display = 'none';
    formToDelete = null;
});

/**
 * Closes the modal if the user clicks outside of it.
 * @param {MouseEvent} event - The click event triggered by the user.
 */
window.addEventListener('click', event => {
    if (event.target === deleteModal) {
        deleteModal.style.display = 'none';
        formToDelete = null;
    }
});
