import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { fetchAPI } from "../api.mjs";

export default function SessionBookingSummary() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);

  // Load session details
  useEffect(() => {
    async function loadSession() {
      if (!sessionId) {
        setMessage("❌ No session ID provided in URL.");
        setLoadingSession(false);
        return;
      }

      try {
        setLoadingSession(true);
        setMessage("");
        const { status, body } = await fetchAPI("GET", `/session/${sessionId}`);
        if (status === 200) {
          setSession(body);
        } else if (status === 404) {
          setMessage("❌ Session not found.");
        } else {
          setMessage("❌ Failed to load session details.");
          console.error("Failed to fetch session:", status, body);
        }
      } catch (err) {
        console.error("Error fetching session:", err);
        setMessage("❌ Error loading session.");
      } finally {
        setLoadingSession(false);
      }
    }
    loadSession();
  }, [sessionId]);

  const handleConfirmBooking = async () => {
  if (!sessionId) return;

  setLoading(true);
  setMessage("");

  try {
    const authKey = localStorage.getItem("auth-key");
    if (!authKey) {
      setMessage("🔒 Please log in to confirm booking.");
      setTimeout(() => navigate("/login"), 1500);
      setLoading(false);   // allow re-click only when not logged in
      return;
    }

    const { status, body } = await fetchAPI("POST", "/booking", { sessionId }, authKey);

    if (status === 200) {
      setMessage("✅ Booking confirmed successfully!");

      // ❗ DO NOT re-enable button
      // Keep loading = true so the button stays disabled
      setTimeout(() => navigate("/my-bookings"), 1500);
      return;
    }

    if (status === 401) {
      setMessage("🔒 Please log in to confirm booking.");
      setTimeout(() => navigate("/login"), 1500);
    } else if (status === 409) {
      const msg = body?.message;
      setMessage(msg || "⚠️ Booking conflict occurred.");
    } else {
      setMessage("❌ Failed to create booking.");
    }

    // For error cases — re-enable button
    setLoading(false);

  } catch (err) {
    console.error("❌ Booking error:", err);
    setMessage("❌ Unexpected error while creating booking.");
    setLoading(false);
  }
};


  const formatTime = (isoString) =>
    new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const formatDate = (isoString) =>
    new Date(isoString).toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" });

  if (loadingSession) {
    return (
      <section className="flex flex-col items-center p-6">
        <h2 className="text-2xl font-semibold mb-4">Session Booking Summary</h2>
        <span className="loading loading-spinner loading-lg"></span>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="flex flex-col items-center p-6">
        <h2 className="text-2xl font-semibold mb-4">Session Booking Summary</h2>
        <p className="mb-3 text-sm text-center">{message || "❌ No session details to display."}</p>
        <button className="btn btn-outline" onClick={() => navigate(-1)}>
          ← Back
        </button>
      </section>
    );
  }

  return (
    <section className="flex flex-col items-center p-6">
      <h2 className="text-2xl font-semibold mb-4">Session Booking Summary</h2>

      {message && <p className="mb-3 text-sm text-center">{message}</p>}

      <div className="card bg-base-100 shadow-xl w-full max-w-md p-6 space-y-2">
        <h3 className="text-xl font-semibold mb-2">{session.activityName}</h3>
        <p><strong>Trainer:</strong> {session.trainerFirstName} {session.trainerLastName}</p>
        <p><strong>Location:</strong> {session.center} ({session.room})</p>
        <p><strong>Date:</strong> {formatDate(session.startTime)}</p>
        <p><strong>Time:</strong> {formatTime(session.startTime)} – {formatTime(session.endTime)}</p>
        <p><strong>Capacity:</strong> {session.maxCapacity}</p>

        <div className="flex justify-between mt-6">
          <button className="btn btn-outline" onClick={() => navigate(-1)}>
            ← Back
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConfirmBooking}
            disabled={loading}
          >
            {loading ? <span className="loading loading-spinner loading-sm"></span> : "Confirm Booking"}
          </button>
        </div>
      </div>
    </section>
  );
}
