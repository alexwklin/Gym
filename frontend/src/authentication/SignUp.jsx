import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import validator from "validator";

export default function SignUp() {
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSignUp = useCallback(async () => {
    setStatus(null);
    setLoading(true);

    const errors = {};

    // Name validation
    if (!/^[a-zA-Z\-'\s]{2,}$/.test(firstName)) {
      errors.firstName = "Missing or invalid first name.";
    }
    if (!/^[a-zA-Z\-'\s]{2,}$/.test(lastName)) {
      errors.lastName = "Missing or invalid last name.";
    }

    // Email validation
    if (!validator.isEmail(email)) {
      errors.email = "Missing or invalid email address.";
    }

    // Password validation
    if (password.length < 6) {
      errors.password = "Password must be at least 6 characters long.";
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setValidationErrors(errors);

    if (Object.keys(errors).length > 0) {
      setLoading(false);
      return;
    }

    try {
      const { status: resStatus, body } = await fetchAPI(
        "POST",
        "/users",
        { firstName, lastName, email, password },
        null
      );

      if (resStatus === 201) {
        setStatus("✅ Sign up successful! Redirecting to login...");
        setTimeout(() => navigate("/"), 1500);
      } else {
        setStatus(body.message || "❌ Sign up failed.");
      }
    } catch (error) {
      setStatus(`❌ Error: ${error}`);
    } finally {
      setLoading(false);
    }
  }, [firstName, lastName, email, password, confirmPassword, navigate]);

  return (
    <section className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
      <h1 className="text-3xl font-bold mb-6">📝 Sign Up</h1>

      <fieldset className="fieldset rounded-xl border border-gray-200 bg-white shadow-lg p-6 max-w-md w-full grid gap-4">
        <legend className="fieldset-legend text-xl font-semibold px-2">Create Account</legend>

        {/* First Name */}
        <div className="flex flex-col">
          <label className="label font-medium mb-1">First Name</label>
          <input
            type="text"
            placeholder="Jane"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className={`input w-full ${validationErrors.firstName ? "border-red-500" : ""}`}
          />
          {validationErrors.firstName && (
            <span className="text-red-500 text-sm mt-1">{validationErrors.firstName}</span>
          )}
        </div>

        {/* Last Name */}
        <div className="flex flex-col">
          <label className="label font-medium mb-1">Last Name</label>
          <input
            type="text"
            placeholder="Doe"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className={`input w-full ${validationErrors.lastName ? "border-red-500" : ""}`}
          />
          {validationErrors.lastName && (
            <span className="text-red-500 text-sm mt-1">{validationErrors.lastName}</span>
          )}
        </div>

        {/* Email */}
        <div className="flex flex-col">
          <label className="label font-medium mb-1">Email</label>
          <input
            type="email"
            placeholder="jane@doe.mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`input w-full ${validationErrors.email ? "border-red-500" : ""}`}
          />
          {validationErrors.email && (
            <span className="text-red-500 text-sm mt-1">{validationErrors.email}</span>
          )}
        </div>

        {/* Password */}
        <div className="flex flex-col">
          <label className="label font-medium mb-1">Password</label>
          <input
            type="password"
            placeholder="********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`input w-full ${validationErrors.password ? "border-red-500" : ""}`}
          />
          {validationErrors.password && (
            <span className="text-red-500 text-sm mt-1">{validationErrors.password}</span>
          )}
        </div>

        {/* Confirm Password */}
        <div className="flex flex-col">
          <label className="label font-medium mb-1">Confirm Password</label>
          <input
            type="password"
            placeholder="********"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={`input w-full ${validationErrors.confirmPassword ? "border-red-500" : ""}`}
          />
          {validationErrors.confirmPassword && (
            <span className="text-red-500 text-sm mt-1">{validationErrors.confirmPassword}</span>
          )}
        </div>

        <button
          onClick={handleSignUp}
          disabled={loading}
          className="btn btn-primary btn-lg w-full mt-4 flex justify-center items-center gap-2"
        >
          Sign Up
          {loading && <span className="loading loading-spinner loading-sm"></span>}
        </button>
      </fieldset>

      {status && <p className="text-center text-sm text-gray-600 mt-4">{status}</p>}
    </section>
  );
}
