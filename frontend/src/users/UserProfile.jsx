import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";
import validator from "validator";

export default function UserProfile() {
  const { user, status, fetchUser } = useAuthenticate();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Load user data
  useEffect(() => {
    if (user) {
      setForm({
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        password: "",
        confirmPassword: "",
      });
    }
  }, [user]);

  // Redirect if not logged in
  useEffect(() => {
    if (
      status === "invalid" ||
      (!user && status !== "resuming" && status !== "loading")
    ) {
      navigate("/");
    }
  }, [status, user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setValidationErrors({});
      setMessage("");
      setLoading(true);

      const errors = {};

      // Name validation
      if (!/^[a-zA-Z\-'\s]{2,}$/.test(form.firstName)) {
        errors.firstName = "Invalid first name.";
      }
      if (!/^[a-zA-Z\-'\s]{2,}$/.test(form.lastName)) {
        errors.lastName = "Invalid last name.";
      }

      // Email validation
      if (!validator.isEmail(form.email)) {
        errors.email = "Invalid email address.";
      }

      // Password validation (optional)
      if (form.password && form.password.length < 6) {
        errors.password = "Password must be at least 6 characters.";
      }
      if (form.password && form.password !== form.confirmPassword) {
        errors.confirmPassword = "Passwords do not match.";
      }

      if (Object.keys(errors).length > 0) {
        setValidationErrors(errors);
        setLoading(false);
        return;
      }

      const authKey = localStorage.getItem("auth-key");
      if (!authKey) {
        setMessage("You must be logged in to update your profile.");
        setLoading(false);
        return;
      }

      try {
        const payload = {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          password: form.password || "",
        };

        const res = await fetchAPI("PUT", "/users/self", payload, authKey);

        if (res.status === 200) {
          setMessage("✅ Profile updated successfully!");
          setForm({ ...form, password: "", confirmPassword: "" });
          await fetchUser(authKey);
        } else {
          setMessage(res.body?.message || "❌ Failed to update profile.");
        }
      } catch (err) {
        console.error("Update profile error:", err);
        setMessage("❌ An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    },
    [form, fetchUser]
  );

  if (status === "resuming" || status === "loading") {
    return (
      <p className="text-center mt-10 text-gray-500 font-medium">
        Loading your profile...
      </p>
    );
  }

  // Input styling helper
  const inputClass = (field) =>
    `input input-bordered w-full ${
      validationErrors[field] ? "border-red-500" : ""
    }`;

  return (
    <main className="min-h-screen bg-gray-50 py-10">
      <section className="max-w-lg mx-auto">
        <h2 className="text-2xl font-bold text-center mb-6">👤 My Profile</h2>

        <form className="bg-white shadow-lg rounded-xl p-6 grid gap-4 border border-gray-200" onSubmit={handleSubmit}>
          {/* First Name */}
          <div>
            <label htmlFor="firstName" className="font-semibold mb-1 block">First Name</label>
            <input
              type="text"
              id="firstName"
              name="firstName"
              value={form.firstName}
              onChange={handleChange}
              className={inputClass("firstName")}
            />
            {validationErrors.firstName && (
              <span className="text-red-500 text-sm">{validationErrors.firstName}</span>
            )}
          </div>

          {/* Last Name */}
          <div>
            <label htmlFor="lastName" className="font-semibold mb-1 block">Last Name</label>
            <input
              type="text"
              id="lastName"
              name="lastName"
              value={form.lastName}
              onChange={handleChange}
              className={inputClass("lastName")}
            />
            {validationErrors.lastName && (
              <span className="text-red-500 text-sm">{validationErrors.lastName}</span>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="font-semibold mb-1 block">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              className={inputClass("email")}
            />
            {validationErrors.email && (
              <span className="text-red-500 text-sm">{validationErrors.email}</span>
            )}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className="font-semibold mb-1 block">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              placeholder="Leave blank to keep current password"
              value={form.password}
              onChange={handleChange}
              className={inputClass("password")}
            />
            {validationErrors.password && (
              <span className="text-red-500 text-sm">{validationErrors.password}</span>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="confirmPassword" className="font-semibold mb-1 block">Confirm Password</label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              placeholder="Leave blank to keep current password"
              value={form.confirmPassword}
              onChange={handleChange}
              className={inputClass("confirmPassword")}
            />
            {validationErrors.confirmPassword && (
              <span className="text-red-500 text-sm">{validationErrors.confirmPassword}</span>
            )}
          </div>

          {/* Message */}
          {message && (
            <p className={`text-center font-semibold ${message.startsWith("✅") ? "text-green-600" : "text-red-600"}`}>
              {message}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg mt-2 flex justify-center items-center gap-2"
          >
            Update
            {loading && <span className="loading loading-spinner loading-sm"></span>}
          </button>
        </form>
      </section>
    </main>
  );
}
