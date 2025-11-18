const loginForm = document.querySelector("form.form-grid");
const emailField = document.getElementById("inputemail");
const passwordField = document.getElementById("inputpassword");

// Create error message spans below inputs
/**
 * Creates an error `<span>` element dynamically and inserts it after a given input field.
 * Used to display inline validation messages below form inputs.
 *
 * @param {HTMLElement} afterElement - The form field element after which the error span will be inserted.
 * @return {HTMLSpanElement} The created error span element.
 */
function createErrorSpan(afterElement) {
    const span = document.createElement("span");
    span.className = "error-message";
    span.style.color = "white";
    span.style.fontSize = "0.9em";
    span.style.display = "none";
    afterElement.insertAdjacentElement("afterend", span);
    return span;
}

const emailError = createErrorSpan(emailField);
const passwordError = createErrorSpan(passwordField);

/**
 * Validates the email field to ensure it is not empty and matches standard email formatting.
 * Displays an inline error message if validation fails.
 *
 * @return {boolean} True if the email is valid, false otherwise.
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
 * Validates that the password field is not empty.
 * Displays an inline error message if the password field is blank.
 *
 * @return {boolean} True if the password is not empty, false otherwise.
 */
function checkPasswordNotEmpty() {
    const password = passwordField.value.trim();
    if (password === "") {
        passwordError.textContent = "Password is required.";
        passwordError.style.display = "block";
        return false;
    }
    passwordError.style.display = "none";
    return true;
}

if (loginForm) {
    emailField.addEventListener("input", checkEmailFormat);
    passwordField.addEventListener("input", checkPasswordNotEmpty);

    /**
     * Handles form submission for the login form.
     * Prevents submission if email or password validation fails.
     *
     * @param {Event} event - The form submit event.
     */
    loginForm.addEventListener("submit", function (event) {
        const validEmail = checkEmailFormat();
        const validPassword = checkPasswordNotEmpty();

        if (!validEmail || !validPassword) {
            event.preventDefault();
        }
    });
}
