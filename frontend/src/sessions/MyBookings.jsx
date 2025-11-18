import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import { API_BASE_URL } from "../api.mjs"; 
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";
import { FaSearch, FaCalendarAlt, FaFileExport } from "react-icons/fa"; 
import { DateTime } from "luxon";

function MyBookings() {
  const { user } = useAuthenticate();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [activities, setActivities] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState(null); // ✅ Track which booking shows inline confirm

  // ✅ Compute default date range: today → +7 days (Brisbane)
  const todayBrisbane = DateTime.now().setZone("Australia/Brisbane").toISODate();
  const nextWeekBrisbane = DateTime.now()
    .setZone("Australia/Brisbane")
    .plus({ days: 7 })
    .toISODate();

  const [startDate, setStartDate] = useState(todayBrisbane);
  const [endDate, setEndDate] = useState(nextWeekBrisbane);
  const [selectedActivity, setSelectedActivity] = useState("");
  const [selectedTrainer, setSelectedTrainer] = useState("");

  useEffect(() => {
    getActivities();
    getTrainers();
    fetchBookings();
  }, []);

  async function fetchBookings() {
    const authKey = localStorage.getItem("auth-key");
    if (!authKey) {
      setMessage("🔒 Please log in to view your bookings.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const query = [];
      query.push("start_date=" + (startDate || todayBrisbane));
      query.push("end_date=" + (endDate || nextWeekBrisbane));
      if (selectedActivity) query.push("activity=" + selectedActivity);
      if (selectedTrainer) query.push("trainer=" + selectedTrainer);

      const qs = "?" + query.join("&");
      const { status, body } = await fetchAPI("GET", `/booking/me${qs}`, null, authKey);

      if (status === 200) {
        const sorted = body.sort(
          (a, b) => new Date(a.session.start_time) - new Date(b.session.start_time)
        );
        setBookings(sorted);
        if (!body.length) setMessage("No bookings found for the selected filters.");
      } else if (status === 401) {
        setMessage("🔒 Unauthorized. Please log in.");
        setTimeout(() => navigate("/login"), 1500);
      } else {
        setMessage("❌ Failed to load bookings.");
      }
    } catch (err) {
      console.error("Error fetching bookings:", err);
      setMessage("❌ Error loading bookings.");
    } finally {
      setLoading(false);
    }
  }

  async function getActivities() {
    try {
      const { status, body } = await fetchAPI("GET", "/activity");
      if (status === 200) setActivities(body);
    } catch (err) {
      console.error(err);
    }
  }

  async function getTrainers() {
    try {
      const { status, body } = await fetchAPI("GET", "/users/trainers");
      if (status === 200) setTrainers(body);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleCancel(bookingId) {
    try {
      const authKey = localStorage.getItem("auth-key");
      if (!authKey) {
        setMessage("🔒 Please log in to cancel bookings.");
        setTimeout(() => navigate("/login"), 1500);
        return;
      }

      const { status, body } = await fetchAPI("DELETE", `/booking/${bookingId}`, null, authKey);
      if (status === 200) {
        setBookings(prev => prev.filter(b => b.id !== bookingId));
        setMessage("✅ Booking cancelled successfully.");
        setConfirmCancelId(null);
      } else if (status === 401) {
        setMessage("🔒 Unauthorized. Please log in.");
        setTimeout(() => navigate("/login"), 1500);
      } else {
        setMessage("❌ Failed to cancel booking.");
        console.error("Cancel booking failed:", status, body);
      }
    } catch (err) {
      console.error("Error cancelling booking:", err);
      setMessage("❌ " + err.message);
    }
  }

  const formatTime = iso =>
    new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const formatDate = iso =>
    new Date(iso).toLocaleDateString([], {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  const formatDateTime = iso =>
    new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

  const grouped = bookings.reduce((acc, b) => {
    const dateKey = new Date(b.session.start_time).toISOString().split("T")[0];
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(b);
    return acc;
  }, {});

 async function handleExportXML() {
  const authKey = localStorage.getItem("auth-key");
  if (!authKey) {
    setMessage("🔒 Please log in to export your bookings.");
    setTimeout(() => navigate("/login"), 1500);
    return;
  }

  // 🧾 Build query string
  const query = [];
  query.push("start_date=" + (startDate || todayBrisbane));
  query.push("end_date=" + (endDate || nextWeekBrisbane));
  if (selectedActivity) query.push("activity=" + selectedActivity);
  if (selectedTrainer) query.push("trainer=" + selectedTrainer);
  const qs = "?" + query.join("&");

  try {
    console.log("📤 Exporting XML with filters:", {
      startDate,
      endDate,
      selectedActivity,
      selectedTrainer,
    });

    const url = `${API_BASE_URL}/booking/me/xml${qs}`;
    console.log("🌐 Fetching XML from:", url);

    const res = await fetch(url, {
      method: "GET",
      headers: {
        "x-auth-key": authKey,
        "Accept": "application/xml", // ✅ backend expects XML
      },
    });

    console.log("📤 Response status:", res.status);
    console.log("📤 Response headers:", Array.from(res.headers.entries()));

    if (!res.ok) {
      const errorText = await res.text();
      console.error("❌ Response body:", errorText);
      throw new Error(`Failed to export XML: ${res.status}`);
    }

    const xmlText = await res.text();
    console.log("✅ XML content received:", xmlText.substring(0, 200), "...");

    // 🧾 Create downloadable file
const blob = new Blob([xmlText], { type: "application/xml" });
const downloadUrl = URL.createObjectURL(blob);

// 🧲 Trigger download
const startStr = startDate || todayBrisbane;
const endStr = endDate || nextWeekBrisbane;

const link = document.createElement("a");
link.href = downloadUrl;
link.download = `my_bookings_${startStr}_to_${endStr}.xml`;
link.click();

URL.revokeObjectURL(downloadUrl);
setMessage("✅ Bookings exported successfully.");

  } catch (err) {
    console.error("❌ Export XML error:", err);
    setMessage("❌ Failed to export XML. " + err.message);
  }
} 

  return (
  <section className="flex flex-col items-center gap-4 p-6">
    <h2 className="text-2xl font-semibold mb-4">My Bookings</h2>

    {/* Filters */}
    <div className="flex flex-wrap justify-center gap-3 w-full max-w-3xl mb-4">
      <div className="flex flex-col items-start">
        <label className="text-sm font-semibold mb-1">Start Date</label>
        <input
          type="date"
          className="input input-bordered"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </div>

      <div className="flex flex-col items-start">
        <label className="text-sm font-semibold mb-1">End Date</label>
        <input
          type="date"
          className="input input-bordered"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </div>

      <select
        className="select select-bordered"
        value={selectedActivity}
        onChange={(e) => setSelectedActivity(e.target.value)}
      >
        <option value="">All Activities</option>
        {activities.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>

      <select
        className="select select-bordered"
        value={selectedTrainer}
        onChange={(e) => setSelectedTrainer(e.target.value)}
      >
        <option value="">All Trainers</option>
        {trainers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.firstName} {t.lastName}
          </option>
        ))}
      </select>

      <button className="btn btn-primary" onClick={fetchBookings}>
        <FaSearch /> Filter
      </button>

      {/* ✅ Export XML button added here */}
      <button className="btn btn-outline" onClick={handleExportXML}>
        <FaFileExport /> Export XML
      </button>
    </div>

    {loading && <span className="loading loading-spinner loading-lg"></span>}
    {message && !loading && <p className="text-center text-sm mb-2">{message}</p>}

    {!loading && bookings.length > 0 && (
      <div className="w-full max-w-3xl">
        {Object.keys(grouped).map((dateKey) => (
          <div key={dateKey} className="mb-6">
            <div className="bg-primary text-white text-lg font-semibold px-4 py-2 rounded-t-lg flex items-center gap-2">
              <FaCalendarAlt /> {formatDate(dateKey)}
            </div>

            <div className="grid grid-cols-1 gap-3 bg-base-200 p-3 rounded-b-lg">
              {grouped[dateKey].map((b) => (
                <div
                  key={b.id}
                  className="card bg-base-100 shadow hover:shadow-md transition"
                >
                  <div className="card-body">
                    <h3 className="card-title">{b.session.activity_name}</h3>
                    <p>
                      <strong>Trainer:</strong>{" "}
                      {b.session.trainer_first_name} {b.session.trainer_last_name}
                      <br />
                      <strong>Location:</strong> {b.session.location_center} (
                      {b.session.location_room})
                      <br />
                      <strong>Time:</strong>{" "}
                      {formatTime(b.session.start_time)} –{" "}
                      {formatTime(b.session.end_time)}
                      <br />
                      <strong>Booked On:</strong> {formatDateTime(b.created)}
                    </p>

                    <div className="card-actions justify-end mt-2">
                      {confirmCancelId === b.id ? (
                        <div className="flex flex-col gap-1 items-center bg-base-300 p-2 rounded">
                          <span className="text-sm font-semibold">
                            Are you sure to cancel this booking?
                          </span>
                          <div className="flex gap-2 mt-1">
                            <button
                              className="btn btn-error btn-sm"
                              onClick={() => handleCancel(b.id)}
                            >
                              Yes
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmCancelId(null)}
                            >
                              No
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          className="btn btn-error btn-sm"
                          onClick={() => setConfirmCancelId(b.id)}
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )}
  </section>
);

}

export default MyBookings;
