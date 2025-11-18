import { useEffect, useState } from "react";
import { useAuthenticate } from "../authentication/useAuthenticate.jsx";
import { useNavigate } from "react-router-dom";
import { fetchAPI } from "../api.mjs";
import { FaSearch, FaCalendarAlt } from "react-icons/fa";
import { DateTime } from "luxon"; // ✅ Added for Brisbane timezone handling

function SessionListView() {
  const { user } = useAuthenticate();
  const navigate = useNavigate();

  // 🔒 BLOCK GUEST + TRAINER
  useEffect(() => {
    if (!user) {
      navigate("/");
      return;
    }

    if (user.role === "trainer") {
      navigate("/");
      return;
    }
  }, [user]);

  const [sessions, setSessions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [trainers, setTrainers] = useState([]);

  // ✅ Default local Brisbane date range: today → +7 days
  const todayBrisbane = DateTime.now().setZone("Australia/Brisbane").toISODate();
  const nextWeekBrisbane = DateTime.now()
    .setZone("Australia/Brisbane")
    .plus({ days: 7 })
    .toISODate();

  const [selectedActivity, setSelectedActivity] = useState("");
  const [selectedTrainer, setSelectedTrainer] = useState("");
  const [startDate, setStartDate] = useState(todayBrisbane);
  const [endDate, setEndDate] = useState(nextWeekBrisbane);
  const [status, setStatus] = useState("Loading sessions...");

  useEffect(() => {
    getActivities();
    getTrainers();
    getSessions();
  }, []);

  /** Fetch all sessions based on filters */
  async function getSessions() {
    setStatus("Loading sessions...");
    try {
      const query = [];
      if (startDate) query.push("startDate=" + startDate);
      if (endDate) query.push("endDate=" + endDate);
      if (selectedActivity) query.push("activityId=" + selectedActivity);
      if (selectedTrainer) query.push("trainerId=" + selectedTrainer);

      const qs = query.length > 0 ? "?" + query.join("&") : "";
      const authKey = localStorage.getItem("auth-key");

      const { status, body } = await fetchAPI("GET", "/session" + qs, null, authKey);

      if (status === 200) {
        const sorted = body.sort(
          (a, b) => new Date(a.startTime) - new Date(b.startTime)
        );
        setSessions(sorted);
        setStatus(sorted.length ? "" : "No sessions found.");
      } else {
        setStatus(body.message || "Failed to fetch sessions.");
      }
    } catch (err) {
      console.error(err);
      setStatus("Error loading sessions.");
    }
  }

  async function getActivities() {
    try {
      const { status, body } = await fetchAPI("GET", "/activity", null, null);
      if (status === 200) setActivities(body);
    } catch (err) {
      console.error(err);
    }
  }

  async function getTrainers() {
    try {
      const { status, body } = await fetchAPI("GET", "/users/trainers", null, null);
      if (status === 200) setTrainers(body);
    } catch (err) {
      console.error(err);
    }
  }

  /** Group sessions by start date */
  const grouped = sessions.reduce((acc, s) => {
    const dateKey = new Date(s.startTime).toISOString().split("T")[0];
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(s);
    return acc;
  }, {});

  const formatTime = (isoString) =>
    new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const formatDate = (isoString) =>
    new Date(isoString).toLocaleDateString([], {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  return (
    <section className="flex flex-col items-center gap-4 p-4">
      <h1 className="text-3xl font-semibold mb-2">Available Sessions</h1>

      {/* Filters */}
      <div className="flex flex-wrap justify-center gap-3 w-full max-w-3xl">
        <select
          className="select select-bordered"
          value={selectedActivity}
          onChange={e => setSelectedActivity(e.target.value)}
        >
          <option value="">All Activities</option>
          {activities.map(a => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>

        <select
          className="select select-bordered"
          value={selectedTrainer}
          onChange={e => setSelectedTrainer(e.target.value)}
        >
          <option value="">All Trainers</option>
          {trainers.map(t => (
            <option key={t.id} value={t.id}>
              {t.firstName} {t.lastName}
            </option>
          ))}
        </select>

        {/* ✅ Added labels and Brisbane defaults */}
        <div className="flex flex-col items-start">
          <label className="text-sm font-semibold mb-1">Start Date</label>
          <div className="flex items-center gap-1">
            <FaCalendarAlt />
            <input
              type="date"
              className="input input-bordered"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col items-start">
          <label className="text-sm font-semibold mb-1">End Date</label>
          <div className="flex items-center gap-1">
            <FaCalendarAlt />
            <input
              type="date"
              className="input input-bordered"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <button className="btn btn-primary" onClick={getSessions}>
          <FaSearch /> Filter
        </button>
      </div>

      {/* Session List by Date */}
      <div className="w-full max-w-3xl mt-4">
        {sessions.length === 0 && status && (
          <p className="text-gray-500 text-center">{status}</p>
        )}

        {Object.keys(grouped).map(dateKey => (
          <div key={dateKey} className="mb-6">
            {/* Date banner */}
            <div className="bg-primary text-white text-lg font-semibold px-4 py-2 rounded-t-lg flex items-center gap-2">
              <FaCalendarAlt /> {formatDate(dateKey)}
            </div>

            {/* Sessions under this date */}
            <div className="grid grid-cols-1 gap-3 bg-base-200 p-3 rounded-b-lg">
              {grouped[dateKey].map(s => (
                <div
                  key={s.id}
                  className="card bg-base-100 shadow hover:shadow-md transition"
                >
                  <div className="card-body">
                    <h2 className="card-title">{s.activityName}</h2>
                    <p>
                      <strong>Time:</strong> {formatTime(s.startTime)} – {formatTime(s.endTime)} <br />
                      <strong>Trainer:</strong> {s.trainerFirstName} {s.trainerLastName} <br />
                      <strong>Location:</strong> {s.center} ({s.room})
                    </p>

                    {/* Book button or cancelled message */}
                    <div className="card-actions justify-end mt-2">
                      {s.deleted ? (
                        <span className="text-red-500 font-semibold">Class Cancelled</span>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => navigate(`/session-booking-summary/${s.id}`)}
                        >
                          Book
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
    </section>
  );
}

export default SessionListView;
