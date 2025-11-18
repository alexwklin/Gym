import express from "express";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { SessionModel } from "../models/SessionModel.mjs";
import { LocationModel } from "../models/LocationModel.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";

/**
 * Controller for managing sessions by trainer users.
 * 
 * This controller allows trainers to:
 * - View their own sessions
 * - Filter sessions by date, location, and activity
 * - Create, update, delete, and restore their sessions
 * - Ensure no scheduling conflicts between sessions
 */
export class TrainerSessionController {
    /** 
     * Express router for trainer session routes.
     * @type {express.Router} 
     */
    static routes = express.Router();

    static {
        // --- List / edit page ---
        this.routes.get(
            "/",
            AuthenticationController.restrict(["trainer"]),
            (req, res) => {
                TrainerSessionController.#renderTrainerSession(req, res);
            }
        );

        this.routes.get(
            "/:id",
            AuthenticationController.restrict(["trainer"]),
            (req, res) => {
                TrainerSessionController.#renderTrainerSession(req, res);
            }
        );

        // --- Handle CRUD ---
        this.routes.post(
            "/",
            AuthenticationController.restrict(["trainer"]),
            (req, res) => {
                TrainerSessionController.#handleSessionManagement(req, res);
            }
        );

        this.routes.post(
            "/:id",
            AuthenticationController.restrict(["trainer"]),
            (req, res) => {
                TrainerSessionController.#handleSessionManagement(req, res);
            }
        );
    }

    /**
     * Render the trainer's session management page.
     * Displays all sessions belonging to the authenticated trainer with filters.
     *
     * @param {express.Request} req - Express request object containing authenticated trainer info.
     * @param {express.Response} res - Express response object to render session data.
     * @returns {Promise<void>} Resolves when the page is rendered with session data or error status.
     * @private
     */
    static async #renderTrainerSession(req, res) {
        const trainerId = req.authenticatedUser.id; // ✅ use authenticatedUser
        const selectedSessionId = req.params.id;

        try {
            // Filters: always force trainerId
            const filters = {
                startDate: req.query.start_date || undefined,
                endDate: req.query.end_date || undefined,
                locationId: req.query.locationId ? Number(req.query.locationId) : undefined,
                activityId: req.query.activityId ? Number(req.query.activityId) : undefined,
                trainerId
            };

            /** @type {Promise<[SessionModel[], LocationModel[], ActivityModel[]]>} */
            const [rawSessions, locations, activities] = await Promise.all([
                SessionModel.getAll(filters),
                LocationModel.getAll(),
                ActivityModel.getAll()
            ]);

            const pad = num => String(num).padStart(2, "0");

             /**
             * Process session data to include formatted dates, times, and relationships.
             * @type {Array<Object>}
             */
            const sessions = rawSessions.map(s => {
                const startDateObj = s.startTime ? new Date(s.startTime) : null;
                const endDateObj = s.endTime ? new Date(s.endTime) : null;

                return {
                    ...s,
                    activity: { name: s.activity_name || "(No activity)" },
                    location: { center: s.center || "(No location)", room: s.room || "" },
                    trainer: { 
                        firstName: s.trainer_first_name || req.authenticatedUser.firstName, 
                        lastName: s.trainer_last_name || req.authenticatedUser.lastName 
                    },
                    date_input: startDateObj
                        ? `${startDateObj.getFullYear()}-${pad(startDateObj.getMonth() + 1)}-${pad(startDateObj.getDate())}`
                        : "",
                    startTime: startDateObj ? `${pad(startDateObj.getHours())}:${pad(startDateObj.getMinutes())}` : "",
                    endTime: endDateObj ? `${pad(endDateObj.getHours())}:${pad(endDateObj.getMinutes())}` : "",
                    start_display: startDateObj ? startDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }) : "",
                    end_display: endDateObj ? endDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" }) : ""
                };
            });

            const selectedSessionRaw = selectedSessionId
                ? sessions.find(s => s.id == selectedSessionId)
                : null;

            const selectedSession = selectedSessionRaw || {
                id: null,
                activityId: "",
                trainerId,
                locationId: "",
                startTime: "",
                endTime: "",
                maxCapacity: 1,
                date_input: ""
            };

            res.render("trainer-session.ejs", {
                sessions,
                selectedSession,
                locations,
                activities,
                trainer: req.authenticatedUser, // ✅ pass authenticatedUser
                filters
            });
        } catch (error) {
            console.error(error);
            res.render("status.ejs", {
                status: "Error",
                message: "Could not load your sessions."
            });
        }
    }

    /**
 * Handle CRUD operations for trainer sessions.
 * Supports the following actions:
 * - `create`: Add a new session
 * - `update`: Modify an existing session
 * - `delete`: Soft-delete a session
 * - `restore`: Restore a previously deleted session
 *
 * Validates input data and checks for schedule conflicts with a 30-minute buffer.
 *
 * @param {express.Request} req - Express request object containing form data and authenticated user.
 * @param {express.Response} res - Express response object used to redirect or render error messages.
 * @returns {Promise<void>} Resolves when the operation is complete. 
 * Redirects the user or renders a status page; does not return data directly.
 * @private
 */
    static async #handleSessionManagement(req, res) {
        const trainerId = req.authenticatedUser.id; // ✅ use authenticatedUser
        const selectedSessionId = req.params.id || req.body.id;
        const formData = req.body;
        const action = formData.action;

        try {
            // CREATE / UPDATE
            if (action === "create" || action === "update") {
                if (!formData.locationId || !formData.activityId) {
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Please select Location and Activity.",
                        showBack: true
                    });
                }
                if (!formData.date || !formData.startTime || !formData.endTime) {
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Please provide date, start time, and end time.",
                        showBack: true
                    });
                }
                if (formData.startTime >= formData.endTime) {
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "Start time must be earlier than end time.",
                        showBack: true
                    });
                }

                const startDateTime = new Date(formData.date + "T" + formData.startTime);
                const endDateTime = new Date(formData.date + "T" + formData.endTime);

                // Conflict check: only with this trainer’s sessions
                const existingSessions = await SessionModel.getAll({
                    startDate: formData.date,
                    endDate: formData.date,
                    trainerId
                });

                const bufferMs = 30 * 60 * 1000;

                const conflict = existingSessions.some(s => {
                    if (selectedSessionId && s.id == selectedSessionId) return false;
                    const existingStart = new Date(s.startTime).getTime();
                    const existingEnd = new Date(s.endTime).getTime();

                    return (startDateTime.getTime() < existingEnd + bufferMs) &&
                        (endDateTime.getTime() > existingStart - bufferMs);
                });

                if (conflict) {
                    return res.render("status.ejs", {
                        status: "Validation Error",
                        message: "This session conflicts with your existing sessions. Ensure a 30-minute buffer.",
                        redirectTo: "/trainer/sessions",
                        backLabel: "Back"
                    });
                }

                const session = new SessionModel(
                    selectedSessionId ? Number(selectedSessionId) : null,
                    Number(formData.activityId),
                    trainerId,
                    Number(formData.locationId),
                    startDateTime,
                    endDateTime,
                    Number(formData.maxCapacity || 1),
                    false
                );

                if (action === "create") {
                    await SessionModel.create(session);
                    return res.redirect("/trainer/sessions");
                } else if (action === "update") {
                    if (!selectedSessionId) throw new Error("No session selected for update");
                    const result = await SessionModel.update(session);
                    if (result.affectedRows > 0) return res.redirect("/trainer/sessions");
                    else throw new Error("Session not found for update");
                }
            }

            // DELETE
            else if (action === "delete") {
                if (!selectedSessionId) throw new Error("No session selected for deletion");
                await SessionModel.delete(Number(selectedSessionId));
                return res.redirect("/trainer/sessions");
            }

            // RESTORE
            else if (action === "restore") {
                if (!selectedSessionId) throw new Error("No session selected for restoration");
                await SessionModel.restore(Number(selectedSessionId));
                return res.redirect("/trainer/sessions");
            }

            // INVALID
            else {
                throw new Error("Invalid action");
            }

        } catch (error) {
            console.error(error);
            return res.render("status.ejs", {
                status: "Database Error",
                message: error.message || "An error occurred while processing your session."
            });
        }
    }
}
