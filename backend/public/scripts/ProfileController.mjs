const profileForm = document.getElementById("profileForm");

const firstNameField = document.getElementById("firstName");
const lastNameField = document.getElementById("lastName");
const emailField = document.getElementById("useremail");
const passwordField = document.getElementById("password");
const confirmPasswordField = document.getElementById("confirmPassword");

const passwordError = document.getElementById("passwordError");

// Hide "passwords do not match" message at start
if (passwordError) {
    passwordError.style.display = "none";
}

/**
 * Creates a hidden error <span> element immediately after the given input element.
 *
 * @param {HTMLElement} afterElement - The input element to place the error span after.
 * @returns {HTMLElement} The created <span> element used to display error messages.
 */
function createErrorSpan(afterElement) {
    const span = document.createElement("span");
    span.className = "error-message";
    span.style.display = "none";
    afterElement.insertAdjacentElement("afterend", span);
    return span;
}

const firstNameError = createErrorSpan(firstNameField);
const lastNameError = createErrorSpan(lastNameField);
const emailError = createErrorSpan(emailField);
const passwordStrengthError = createErrorSpan(passwordField);

/**
 * Validates that a required field is not empty.
 *
 * @param {HTMLInputElement} field - The input field to check.
 * @param {HTMLElement} errorSpan - The span element where error messages are shown.
 * @param {string} fieldName - The display name of the field for error messages.
 * @returns {boolean} True if the field is filled, false otherwise.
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
 * Validates the email field format.
 *
 * @returns {boolean} True if the email is valid, false otherwise.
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
 * Validates password strength according to rules: at least 8 characters, uppercase, lowercase, number, special character.
 * Empty password is allowed (for unchanged password scenario).
 *
 * @returns {boolean} True if password is strong or empty, false otherwise.
 */
function checkPasswordStrength() {
    const password = passwordField.value.trim();

    // Allow empty password (keep existing password)
    if (password === "") {
        passwordStrengthError.style.display = "none";
        return true; // not required to change
    }

    const rules = [
        /.{8,}/,               // Minimum 8 characters
        /[A-Z]/,               // At least one uppercase
        /[a-z]/,               // At least one lowercase
        /\d/,                  // At least one number
        /[!@#$%^&*(),.?":{}|<>]/ // At least one special character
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
 * Checks if the password and confirm password fields match.
 *
 * @returns {boolean} True if passwords match or are both empty, false otherwise.
 */
function checkPasswordsMatch() {
    const password = passwordField.value.trim();
    const confirmPassword = confirmPasswordField.value.trim();

    // If both are blank → no error
    if (password === "" && confirmPassword === "") {
        passwordError.style.display = "none";
        return true;
    }

    if (password !== confirmPassword) {
        passwordError.style.display = "block";
        return false;
    } else {
        passwordError.style.display = "none";
        return true;
    }
}

// === Event Listeners for Real-Time Feedback ===
if (profileForm) {
    /**
     * Validate first name field on input.
     * @listens input
     */
    firstNameField.addEventListener("input", () => checkRequiredField(firstNameField, firstNameError, "First name"));

    /**
     * Validate last name field on input.
     * @listens input
     */
    lastNameField.addEventListener("input", () => checkRequiredField(lastNameField, lastNameError, "Last name"));

    /**
     * Validate email field format on input.
     * @listens input
     */
    emailField.addEventListener("input", checkEmailFormat);

    /**
     * Validate password strength and matching on input.
     * @listens input
     */
    passwordField.addEventListener("input", () => {
        checkPasswordStrength();
        checkPasswordsMatch();
    });

    /**
     * Validate confirm password matching on input.
     * @listens input
     */
    confirmPasswordField.addEventListener("input", checkPasswordsMatch);

    /**
     * Validate entire profile form on submit and prevent submission if invalid.
     * @listens submit
     * @param {Event} event - The form submission event.
     */
    profileForm.addEventListener("submit", function (event) {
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
