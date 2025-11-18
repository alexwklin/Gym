const joinForm = document.getElementById("joinForm");

const firstNameField = document.getElementById("firstName");
const lastNameField = document.getElementById("lastName");
const emailField = document.getElementById("useremail");
const passwordField = document.getElementById("password");
const confirmPasswordField = document.getElementById("confirmPassword");

const passwordError = document.getElementById("passwordError");

// Make sure the "passwords do not match" message is hidden at start
if (passwordError) {
    passwordError.style.display = "none";
}

// Create extra error message spans
/**
 * Creates an error `<span>` element dynamically and inserts it after a given field.
 * Used to display inline validation messages.
 *
 * @param {HTMLElement} afterElement - The form field element after which the error span will be inserted.
 * @return {HTMLSpanElement} The created error span element.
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

// === Validation Functions ===
/**
 * Checks if a given input field is filled out. If empty, displays an error message.
 *
 * @param {HTMLInputElement} field - The form field to validate.
 * @param {HTMLElement} errorSpan - The span element to show the error message in.
 * @param {string} fieldName - The name of the field to display in the error message.
 * @return {boolean} True if the field is not empty, false otherwise.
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
 * Validates the email format of the email input field.
 * Displays an error if the field is empty or if the email format is invalid.
 *
 * @return {boolean} True if the email format is valid, false otherwise.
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
 * Validates the password strength based on the following rules:
 * - At least 8 characters
 * - Contains uppercase and lowercase letters
 * - Contains at least one number
 * - Contains at least one special character
 *
 * @return {boolean} True if the password meets the strength criteria, false otherwise.
 */
function checkPasswordStrength() {
    const password = passwordField.value.trim();
    const rules = [
        /.{8,}/,              // 8+ characters
        /[A-Z]/,              // uppercase
        /[a-z]/,              // lowercase
        /\d/,                 // number
        /[!@#$%^&*(),.?":{}|<>]/ // special char
    ];

    if (password === "") {
        passwordStrengthError.textContent = "Password is required.";
        passwordStrengthError.style.display = "block";
        return false;
    }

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
 * Displays an error if the passwords do not match.
 *
 * @return {boolean} True if passwords match, false otherwise.
 */
function checkPasswordsMatch() {
    const password = passwordField.value.trim();
    const confirmPassword = confirmPasswordField.value.trim();

    // Hide error if confirm password is empty
    if (confirmPassword === "") {
        passwordError.style.display = "none";
        return false; // not yet valid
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
if (joinForm) {
    firstNameField.addEventListener("input", () => checkRequiredField(firstNameField, firstNameError, "First name"));
    lastNameField.addEventListener("input", () => checkRequiredField(lastNameField, lastNameError, "Last name"));
    emailField.addEventListener("input", checkEmailFormat);

    passwordField.addEventListener("input", () => {
        checkPasswordStrength();
        checkPasswordsMatch();
    });

    confirmPasswordField.addEventListener("input", checkPasswordsMatch);

    // On form submit
    /**
     * Handles form submission.
     * Prevents submission if any validation fails.
     *
     * @param {Event} event - The form submit event.
     */
    joinForm.addEventListener("submit", function (event) {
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
