import express from "express";
import { SessionModel } from "../models/SessionModel.mjs";
import { SessionUserModel } from "../models/SessionUserModel.mjs";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { LocationModel } from "../models/LocationModel.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";
import { TrainerModel } from "../models/TrainerModel.mjs";
import { BookingModel } from "../models/BookingModel.mjs"; 

/**
 * Controller for managing sessions.
 *
 * Provides features for:
 * - Viewing the session list with optional filters.
 * - Viewing session details.
 * - Managing sessions (CRUD operations) for admins, trainers, and members.
 */
export class SessionController {
  
  /**
   * The routes defined by the SessionController
   */
  static routes = express.Router();

  static {
    /**
     * GET /
     * Public route to display a list of sessions.
     */
    this.routes.get("/", this.viewSessionList.bind(this));

    /**
     * GET /edit
     * Authenticated route for session management page.
     */
    this.routes.get(
      "/edit",
      AuthenticationController.restrict(["admin", "trainer", "member"]),
      this.viewSessionManagement.bind(this)
    );

     /**
     * GET /edit/:id
     * Authenticated route to edit a specific session.
     */
    this.routes.get(
      "/edit/:id",
      AuthenticationController.restrict(["admin", "trainer", "member"]),
      this.viewSessionManagement.bind(this)
    );

    /**
     * POST /edit
     * Authenticated route to handle session create/update/delete actions.
     */
    this.routes.post(
      "/edit",
      AuthenticationController.restrict(["admin", "trainer", "member"]),
      this.handleSessionManagement.bind(this)
    );

    /**
     * POST /edit/:id
     * Authenticated route to handle actions for a specific session.
     */
    this.routes.post(
      "/edit/:id",
      AuthenticationController.restrict(["admin", "trainer", "member"]),
      this.handleSessionManagement.bind(this)
    );

     /**
     * GET /:id
     * Public route to view the details of a single session.
     */
    this.routes.get("/:id", this.viewSessionDetails.bind(this));

  }

 /**
   * Display the list of sessions with optional filters (activity, location, trainer, date range).
   * 
   * - Trainers automatically filter to only see their sessions unless another filter is applied.
   * - Preloads related activities, locations, and trainers for filtering UI.
   *
   * @async
   * @param {import("express").Request} req - Express request object
   * @param {import("express").Response} res - Express response object
   * @returns {Promise<void>}
   */
static async viewSessionList(req, res) {
  console.log("📌 Entered viewSessionList");
  const currentUser = req.session.user || {};

  try {
    let filters = {
      activityId: req.query.activityId ? Number(req.query.activityId) : undefined,
      locationId: req.query.locationId ? Number(req.query.locationId) : undefined,
      trainerId: req.query.trainerId ? Number(req.query.trainerId) : undefined,
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
    };

    // Default trainer filter to logged-in trainer if role = trainer and no filter applied
    if (currentUser.role === "trainer" && !filters.trainerId) {
      filters.trainerId = currentUser.id;
    }

    // Pass includeDeleted: true to fetch all sessions, including deleted
    const [sessions, locations, activities, trainers] = await Promise.all([
      SessionModel.getAll({ ...filters, includeDeleted: true }),
      LocationModel.getAll(),
      ActivityModel.getAll(),
      TrainerModel.getAll(),
    ]);

    const toLocalDateValue = (dateObj) => {
      if (!dateObj) return "";
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, "0");
      const d = String(dateObj.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const processedSessions = sessions.map((s) => {
      const startDateObj = s.startTime ? new Date(s.startTime) : null;
      const endDateObj = s.endTime ? new Date(s.endTime) : null;

      return {
        ...s,
        activity: { id: s.activityId, name: s.activity_name || "(No activity)" },
        location: { id: s.locationId, center: s.center || "(No location)", room: s.room || "" },
        trainer: { id: s.trainerId, firstName: s.trainer_first_name || "(No trainer)", lastName: s.trainer_last_name || "" },
        date_value: toLocalDateValue(startDateObj),
        start_display: startDateObj
          ? startDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "(No start)",
        end_display: endDateObj
          ? endDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "(No end)",
        maxCapacity: Number(s.maxCapacity ?? 0),
        deleted: s.deleted === 1, // ensure deleted flag is boolean
      };
    });

    res.render("sessions.ejs", {
      sessions: processedSessions,
      user: currentUser,
      locations,
      activities,
      trainers,
      filters,
      disableTrainerFilter: currentUser.role === "trainer",
    });
  } catch (err) {
    console.error(err);
    res.render("status.ejs", { status: "Error", message: "Could not load sessions." });
  }
}

/**
   * Display detailed information about a single session.
   *
   * @async
   * @param {import("express").Request} req - Express request object
   * @param {import("express").Response} res - Express response object
   * @returns {Promise<void>}
   */

  static async viewSessionDetails(req, res) {
    console.log("📌 Entered viewSessionDetails");
    const sessionId = Number(req.params.id);
    if (!sessionId || isNaN(sessionId)) {
      return res.render("status.ejs", { status: "Invalid Session", message: "Invalid session ID." });
    }

    try {
      const session = await SessionModel.getById(sessionId);
      res.render("session_details.ejs", { session });
    } catch (error) {
      console.error(error);
      res.render("status.ejs", { status: "Session not found", message: error.message });
    }
  }

  /**
   * Display the session management page.
   *
   * - Allows admins, trainers, and members to view and edit sessions.
   * - Preloads sessions along with last updated user info.
   *
   * @async
   * @param {import("express").Request} req - Express request object
   * @param {import("express").Response} res - Express response object
   * @returns {Promise<void>}
   */
  static async viewSessionManagement(req, res) {
    console.log("📌 Entered viewSessionManagement");
    const selectedSessionId = req.params.id ? Number(req.params.id) : null;

    try {
      const sessionsWithUpdatedByUsers = await SessionUserModel.getAll();
      const selectedSession =
        sessionsWithUpdatedByUsers.find((e) => e.session.id == selectedSessionId)?.session ??
        new SessionModel(null, null, null, null, "", "", 0, false);

      res.render("session_management.ejs", {
        sessionsWithUpdatedByUsers,
        selectedSession,
        role: req.authenticatedUser.role,
      });
    } catch (error) {
      console.error(error);
      res.render("status.ejs", { status: "Error", message: "Could not load session management page." });
    }
  }

   /**
   * Handle session management form submissions.
   *
   * Supports the following actions:
   * - **create**: Add a new session.
   * - **update**: Update an existing session.
   * - **delete**: Delete an existing session.
   *
   * @async
   * @param {import("express").Request} req - Express request object
   * @param {import("express").Response} res - Express response object
   * @returns {Promise<void>}
   */
  static async handleSessionManagement(req, res) {
    console.log("📌 Entered handleSessionManagement");
    const selectedSessionId = req.params.id ? Number(req.params.id) : null;
    const formData = req.body;
    const action = formData.action;

    const session = new SessionModel(
      selectedSessionId,
      Number(formData.activityId),
      Number(formData.trainerId),
      Number(formData.locationId),
      formData.startTime,
      formData.endTime,
      Number(formData.maxCapacity),
      false
    );

    try {
      if (action === "create") {
        await SessionModel.create(session);
        res.redirect("/sessions/edit");
      } else if (action === "update") {
        const result = await SessionModel.update(session);
        result.affectedRows > 0
          ? res.redirect("/sessions/edit")
          : res.render("status.ejs", { status: "Update Failed", message: "Session not found." });
      } else if (action === "delete") {
        const result = await SessionModel.delete(session.id);
        result.affectedRows > 0
          ? res.redirect("/sessions/edit")
          : res.render("status.ejs", { status: "Delete Failed", message: "Session not found." });
      } else {
        res.render("status.ejs", { status: "Invalid Action", message: "Unsupported form action." });
      }
    } catch (error) {
      console.error(error);
      res.render("status.ejs", { status: "Database Error", message: "Could not process session." });
    }
  }
}