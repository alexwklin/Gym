import { useState, useEffect } from "react";
import { useAuthenticate } from "./useAuthenticate.jsx";
import { useNavigate } from "react-router-dom";

function LoginView() {
  const { login, status, user } = useAuthenticate();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Redirect if user is logged in
  useEffect(() => {
    if (!user) return; // do nothing if not logged in

    if (user.role === "trainer") {
      navigate("/trainer-sessions", { replace: true });
    } else {
      navigate("/session", { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Email and password are required.");
      return;
    }

    try {
      await login(email, password);

      // Check login result
      if (typeof status === "string" && status !== "authenticating") {
        setError(status); // show login failure message inline
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("Unexpected error occurred. Please try again.");
    }
  };

  return (
    <section className="flex flex-col gap-4 p-4 items-center max-w-md mx-auto">
       <div
        style={{
          backgroundImage: "url('/img/gym.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {/* The logo */}
        <img
          src="/img/logo-1.gif"
          alt="App Logo"
          className="w-32 h-auto my-4"
          style={{
            // background height = 1.5 × logo height
            // logo (w-32) = ~8rem → height ≈ 8rem * 1.5 = 12rem
            height: "auto",
            aspectRatio: "auto",
          }}
        />
      </div>

      <h1 className="text-3xl text-black font-semibold mb-2">User Login</h1>

      <form className="w-full flex flex-col gap-3" onSubmit={handleSubmit}>
        <label className="flex flex-col">
          <span className="mb-1 font-semibold text-black">Email</span>
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input input-bordered w-full"
          />
        </label>

        <label className="flex flex-col">
          <span className="mb-1 font-semibold text-black">Password</span>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input input-bordered w-full"
          />
        </label>

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <button
          type="submit"
          className="btn btn-primary btn-lg mt-2"
          disabled={status === "authenticating"}
        >
          {status === "authenticating" ? (
            <span className="loading loading-spinner"></span>
          ) : (
            "Login"
          )}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-lg mt-2"
          onClick={() => navigate("/signup")}
        >
          Sign Up
        </button>
      </form>

      {/* Optional: show login status below form */}
      {status && status !== "authenticating" && !user && (
        <p className="text-gray-600 text-sm mt-2">{status}</p>
      )}
    </section>
  );
}

export default LoginView;
