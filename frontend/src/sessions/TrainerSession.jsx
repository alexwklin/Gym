import { useState, useEffect } from "react"
import { useAuthenticate } from "../authentication/useAuthenticate.jsx"
import { useNavigate } from "react-router-dom"
import { fetchAPI } from "../api.mjs"
import { FaSearch, FaCalendarAlt, FaTrash, FaFileExport } from "react-icons/fa"
import { DateTime } from "luxon"

function TrainerSession() {
  const { user } = useAuthenticate()
  const navigate = useNavigate()

  const [sessions, setSessions] = useState([])
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [status, setStatus] = useState("Loading sessions...")
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  useEffect(() => {
    const today = DateTime.now().setZone("Australia/Brisbane").toISODate()
    const future7 = DateTime.now().setZone("Australia/Brisbane").plus({ days: 7 }).toISODate()
    setStartDate(today)
    setEndDate(future7)
  }, [])

  useEffect(() => {
    if (user?.role !== "trainer") return
    if (!startDate || !endDate) return
    getTrainerSessions()
  }, [user, startDate, endDate])

  async function getTrainerSessions() {
    setStatus("Loading sessions...")
    try {
      const authKey = localStorage.getItem("auth-key")
      const qs = `?startDate=${startDate}&endDate=${endDate}`
      const { status, body } = await fetchAPI(
        "GET",
        `/session/trainer/${user.id}${qs}`,
        null,
        authKey
      )

      if (status === 200) {
        const sorted = body.sort(
          (a, b) => new Date(a.startTime) - new Date(b.startTime)
        )
        setSessions(sorted)
        setStatus(sorted.length ? "" : "No sessions found.")
      } else {
        setStatus(body.message || "Failed to fetch sessions.")
      }
    } catch (err) {
      console.error(err)
      setStatus("Error loading sessions.")
    }
  }

  async function handleExportXML() {
    try {
      const authKey = localStorage.getItem("auth-key")
      const qs = `?startDate=${startDate}&endDate=${endDate}`
      const url = `http://localhost:8080/api/session/trainer/${user.id}/export${qs}`

      console.log("📤 Exporting trainer sessions XML:", { url })

      const response = await fetch(url, {
        headers: {
          "x-auth-key": authKey,
          "Accept": "text/xml",
        },
      })

      console.log("📤 Response status:", response.status)
      if (!response.ok) throw new Error(`Failed to export XML: ${response.status}`)

      const blob = await response.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = downloadUrl
      a.download = `trainer_sessions_${startDate}_to_${endDate}.xml`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(downloadUrl)

      console.log("✅ XML file downloaded successfully")
    } catch (error) {
      console.error("❌ Export XML error:", error)
      alert(error.message)
    }
  }

  async function handleDelete(sessionId) {
    try {
      const authKey = localStorage.getItem("auth-key")
      const { status, body } = await fetchAPI("DELETE", `/session/${sessionId}`, null, authKey)
      if (status === 200) {
        setSessions(prev =>
          prev.map(s => (s.id === sessionId ? { ...s, deleted: true } : s))
        )
        setConfirmDeleteId(null)
      } else {
        alert(body.message || "Failed to delete session.")
      }
    } catch (err) {
      console.error(err)
      alert("Error deleting session.")
    }
  }

  const grouped = sessions.reduce((acc, s) => {
    const dateKey = new Date(s.startTime).toISOString().split("T")[0]
    if (!acc[dateKey]) acc[dateKey] = []
    acc[dateKey].push(s)
    return acc
  }, {})

  const formatTime = iso => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  const formatDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" })

  if (!user) return <p>Loading user...</p>
  if (user.role !== "trainer") {
    navigate("/session")
    return null
  }

  return (
    <section className="flex flex-col items-center gap-4 p-4">
      <h1 className="text-3xl font-semibold mb-2 text-black">Trainer Sessions</h1>

      {/* Filters */}
      <div className="flex flex-wrap justify-center gap-3 w-full max-w-3xl mb-4">
        <div className="flex flex-col items-start">
          <label className="text-sm font-semibold mb-1">Start Date</label>
          <input
            type="date"
            className="input input-bordered"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
          />
        </div>

        <div className="flex flex-col items-start">
          <label className="text-sm font-semibold mb-1">End Date</label>
          <input
            type="date"
            className="input input-bordered"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
          />
        </div>

        <button className="btn btn-primary mt-6" onClick={getTrainerSessions}>
          <FaSearch /> Filter
        </button>

        <button className="btn btn-secondary mt-6" onClick={handleExportXML}>
          <FaFileExport /> Export XML
        </button>
      </div>

      {/* Session list */}
      <div className="w-full max-w-3xl mt-4">
        {sessions.length === 0 && status && (
          <p className="text-gray-500 text-center">{status}</p>
        )}

        {Object.keys(grouped).map(dateKey => (
          <div key={dateKey} className="mb-6">
            <div className="bg-primary text-white text-lg font-semibold px-4 py-2 rounded-t-lg flex items-center gap-2">
              <FaCalendarAlt /> {formatDate(dateKey)}
            </div>

            <div className="grid grid-cols-1 gap-3 bg-base-200 p-3 rounded-b-lg">
              {grouped[dateKey].map(s => (
                <div
                  key={s.id}
                  className={`card bg-base-100 shadow hover:shadow-md transition flex flex-col md:flex-row justify-between items-start md:items-center ${s.deleted ? "opacity-60" : ""}`}
                >
                  <div
                    className="card-body cursor-pointer"
                    onClick={() => navigate(`/session-booking-summary/${s.id}`)}
                  >
                    <h2 className="card-title">{s.activityName}</h2>
                    <p>
                      <strong>Time:</strong> {formatTime(s.startTime)} – {formatTime(s.endTime)} <br />
                      <strong>Location:</strong> {s.center} ({s.room})
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 items-end mr-3">
                    {!s.deleted ? (
                      <>
                        {confirmDeleteId === s.id ? (
                          <div className="flex flex-col gap-1 items-center bg-base-300 p-2 rounded">
                            <span className="text-sm font-semibold">Are you sure to cancel this session?</span>
                            <div className="flex gap-2 mt-1">
                              <button
                                className="btn btn-error btn-sm"
                                onClick={() => handleDelete(s.id)}
                              >
                                Yes
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                No
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            className="btn btn-error btn-sm"
                            onClick={() => setConfirmDeleteId(s.id)}
                          >
                            Cancel
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-red-600 font-semibold">Cancelled</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default TrainerSession
