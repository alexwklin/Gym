import express from "express";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { SessionModel } from "../models/SessionModel.mjs";
import { LocationModel } from "../models/LocationModel.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";
import { TrainerModel } from "../models/TrainerModel.mjs";

/**
 * Controller for managing sessions by admin users.
 * Provides routes for listing, creating, updating, deleting, and restoring sessions.
 */
export class AdminSessionController {
    /** @type {express.Router} Router for admin session routes */
    static routes = express.Router();

    static {
        // --- Route: Admin session list / edit page ---
        this.routes.get("/", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminSessionController.#renderAdminSession(req, res);
        });

        this.routes.get("/:id", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminSessionController.#renderAdminSession(req, res);
        });

        // --- Route: Handle session management actions ---
        this.routes.post("/", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminSessionController.#handleSessionManagement(req, res);
        });

        this.routes.post("/:id", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminSessionController.#handleSessionManagement(req, res);
        });
    }

    /**
     * Render the admin session page with all sessions, filters, and selection for editing.
     * Maps sessions to include display-friendly date and time, activity, location, and trainer info.
     * @private
     * @param {import("express").Request} req - Express request object with query params and optional session ID
     * @param {import("express").Response} res - Express response object for rendering templates
     * @returns {Promise<void>} Renders the admin-session page or an error status page
     */
    static async #renderAdminSession(req, res) {
        const selectedSessionId = req.params.id;

        try {
            // --- Filters ---
            const filters = {
                startDate: req.query.start_date || undefined,
                endDate: req.query.end_date || undefined,
                locationId: req.query.locationId ? Number(req.query.locationId) : undefined,
                activityId: req.query.activityId ? Number(req.query.activityId) : undefined,
                trainerId: req.query.trainerId ? Number(req.query.trainerId) : undefined
            };

            // --- Fetch all required data ---
            const [rawSessions, locations, activities, trainers] = await Promise.all([
                SessionModel.getAll(filters),
                LocationModel.getAll(),
                ActivityModel.getAll(),
                TrainerModel.getAll()
            ]);

            /** @param {number} num */
            const pad = num => String(num).padStart(2, "0");

            // --- Map sessions for template ---
            const sessions = rawSessions.map(s => {
                const startDateObj = s.startTime ? new Date(s.startTime) : null;
                const endDateObj = s.endTime ? new Date(s.endTime) : null;

                const localDateStr = startDateObj
                    ? `${startDateObj.getFullYear()}-${pad(startDateObj.getMonth() + 1)}-${pad(startDateObj.getDate())}`
                    : "";

                return {
                    ...s,
                    activity: { name: s.activity_name || "(No activity)" },
                    location: { center: s.center || "(No location)", room: s.room || "" },
                    trainer: { firstName: s.trainer_first_name || "", lastName: s.trainer_last_name || "" },
                    date_input: localDateStr,
                    startTime: startDateObj ? `${pad(startDateObj.getHours())}:${pad(startDateObj.getMinutes())}` : "",
                    endTime: endDateObj ? `${pad(endDateObj.getHours())}:${pad(endDateObj.getMinutes())}` : "",
                    start_display: startDateObj ? startDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }) : "",
                    end_display: endDateObj ? endDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }) : ""
                };
            });

            // --- Selected session for editing ---
            const selectedSessionRaw = selectedSessionId
                ? sessions.find(s => s.id == selectedSessionId)
                : null;

            const selectedSession = selectedSessionRaw || {
                id: null,
                activityId: "",
                trainerId: "",
                locationId: "",
                startTime: "",
                endTime: "",
                maxCapacity: 1,
                date_input: ""
            };

            if (selectedSessionRaw) {
                selectedSession.date = selectedSession.date_input;
            }

            // --- Render template ---
            res.render("admin-session.ejs", {
                sessions,
                selectedSession,
                locations,
                activities,
                trainers,
                filters
            });

        } catch (error) {
            console.error(error);
            res.render("status.ejs", {
                status: "Error",
                message: "Could not load sessions."
            });
        }
    }

    /**
     * Handle session management actions: create, update, delete, restore.
     * Performs validation checks and database operations using SessionModel.
     * @private
     * @param {import("express").Request} req - Express request object containing body data and optional params
     * @param {import("express").Response} res - Express response object for rendering templates or redirecting
     * @returns {Promise<void>} Redirects to admin sessions page or renders an error status page
     */
    static async #handleSessionManagement(req, res) {
        const selectedSessionId = req.params.id || req.body.id;
        const formData = req.body;
        const action = formData.action;

        console.log("📌 Handling session management");
        console.log("Form data:", formData);
        console.log("Action received:", action);

        try {
            // ===== CREATE / UPDATE =====
            if (action === "create" || action === "update") {
                // Validate required selection fields
                if (!formData.locationId || !formData.activityId || !formData.trainerId) {
                    console.log("⚠️ Missing selection field(s)");
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Please select Location, Activity, and Trainer.",
                        showBack: true 
                    });
                }

                if (!formData.date || !formData.startTime || !formData.endTime) {
                    console.log("⚠️ Missing date/time fields");
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Please provide date, start time, and end time.",
                        showBack: true 
                    });
                }

                if (formData.startTime >= formData.endTime) {
                    console.log("⚠️ Start time must be earlier than end time");
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Start time must be earlier than end time.",
                        showBack: true 
                    });
                }

                const startDateTime = new Date(formData.date + "T" + formData.startTime);
                const endDateTime = new Date(formData.date + "T" + formData.endTime);

                // --- 30-minute buffer check ---
                const existingSessions = await SessionModel.getAll({
                    startDate: formData.date,
                    endDate: formData.date
                });

                const bufferMs = 30 * 60 * 1000;

                const conflict = existingSessions.some(s => {
                    if (selectedSessionId && s.id == selectedSessionId) return false;
                    const existingStart = new Date(s.startTime).getTime();
                    const existingEnd = new Date(s.endTime).getTime();

                    const sameLocation = s.locationId == formData.locationId;
                    const sameTrainer = s.trainerId == formData.trainerId;

                    if (!sameLocation && !sameTrainer) return false;

                    return (startDateTime.getTime() < existingEnd + bufferMs) &&
                        (endDateTime.getTime() > existingStart - bufferMs);
                });

                if (conflict) {
                    console.log("⚠️ Session conflicts with existing sessions");
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "This session conflicts with another session. Ensure a 30-minute buffer for the same location or trainer.",
                        redirectTo: "/admin/sessions",
                        backLabel: "Back"
                    });
                }

                // --- Create or update session ---
                const session = new SessionModel(
                    selectedSessionId ? Number(selectedSessionId) : null,
                    Number(formData.activityId),
                    Number(formData.trainerId),
                    Number(formData.locationId),
                    startDateTime,
                    endDateTime,
                    Number(formData.maxCapacity || 1),
                    false
                );

                if (action === "create") {
                    console.log("✅ Creating session");
                    await SessionModel.create(session);
                    return res.redirect("/admin/sessions");
                } else if (action === "update") {
                    if (!selectedSessionId) throw new Error("No session selected for update");
                    console.log("✅ Updating session", selectedSessionId);
                    const result = await SessionModel.update(session);
                    if (result.affectedRows > 0) return res.redirect("/admin/sessions");
                    else throw new Error("Session not found for update");
                }

            // ===== DELETE =====
            } else if (action === "delete") {
                if (!selectedSessionId) throw new Error("No session selected for deletion");
                console.log("❌ Deleting session", selectedSessionId);
                const result = await SessionModel.delete(Number(selectedSessionId));
                if (result.affectedRows > 0) return res.redirect("/admin/sessions");
                else throw new Error("Session not found for deletion");

            // ===== RESTORE =====
            } else if (action === "restore") {
                if (!selectedSessionId) throw new Error("No session selected for restoration");
                console.log("♻️ Restoring session", selectedSessionId);
                const result = await SessionModel.restore(Number(selectedSessionId));
                if (result.affectedRows > 0) return res.redirect("/admin/sessions");
                else throw new Error("Session not found for restoration");

            // ===== INVALID ACTION =====
            } else {
                console.log("⚠️ Invalid action received:", action);
                throw new Error("Invalid action");
            }

        } catch (error) {
            console.error(error);
            return res.render("status.ejs", {
                status: "Database Error",
                message: error.message || "An error occurred while processing the session."
            });
        }
    }

}
