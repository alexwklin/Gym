import express from "express";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { UserModel } from "../models/UserModel.mjs";
import { SessionModel } from "../models/SessionModel.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";
import { LocationModel } from "../models/LocationModel.mjs";
import { BookingSessionModel } from "../models/BookingSessionModel.mjs";


/**
 * Controller for managing admin bookings.
 * Provides routes for viewing, confirming, and cancelling bookings.
 */
export class AdminBookingController {
  /**
   * The routes defined by AdminBookingController for managing admin bookings.
   * @type {express.Router}
   */
  static routes = express.Router();

   // --- Routes defined in the static block ---
  static {
   // Admin bookings page route
    this.routes.get("/", AuthenticationController.restrict(["admin"]), (req, res) => {
      AdminBookingController.renderPage(req, res);
    });

    // Cancel booking route
    this.routes.post("/:bookingId/cancel", AuthenticationController.restrict(["admin"]), (req, res) => {
      AdminBookingController.cancelBooking(req, res);
    });


 // --- Admin creates new booking with validation like confirmBooking ---
/**
     * POST /:sessionId/confirm
     * Admin creates a new booking for a user with validation.
     * Performs duplicate booking check, time conflict check, and 30-minute buffer check.
     * 
     * @param {express.Request} req - Request object containing sessionId, userId, and session data.
     * @param {express.Response} res - Response object used to return JSON or render a status page.
     * @returns {Promise<void>} Responds with booking confirmation or error status.
     */
this.routes.post("/:sessionId/confirm",
  AuthenticationController.restrict(["admin"]),
  async (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const userId = Number(req.body.userId);
    const isJson = req.headers.accept?.includes("application/json") || req.xhr;

    /**
         * Helper function to send a response as JSON or rendered page.
         * @param {number} statusCode - HTTP status code to return.
         * @param {object} data - Response payload including status and message.
         */
    const sendResponse = (statusCode, data) => {
      if (isJson) return res.status(statusCode).json(data);
      return res.status(statusCode).render("status", { ...data, user: req.session.user });
    };

    console.log("📌 [AdminBooking] POST /:sessionId/confirm", { sessionId, userId });

    try {
      // --- Validate Input ---
      if (!userId || isNaN(userId)) return sendResponse(400, { status: "Invalid User", message: "User ID is missing or invalid." });
      if (!sessionId || isNaN(sessionId)) return sendResponse(400, { status: "Invalid Session", message: "Session ID is missing or invalid." });

      // --- Fetch user & session ---
      const [user, session] = await Promise.all([
        UserModel.getById(userId),
        BookingSessionModel.getById(sessionId)
      ]);

      console.log("📌 [Debug] Session fetched from DB:", session);

      if (!user) return sendResponse(404, { status: "User Not Found", message: "The selected user does not exist." });
      if (!session) return sendResponse(404, { status: "Session Not Found", message: "This session does not exist or has been deleted." });

      // --- Check session times ---
      if (!session.start_time || !session.end_time) {
        console.warn("⚠️ Session times invalid or missing:", session);
        return sendResponse(400, { status: "Invalid Session Times", message: "Session has invalid start or end time." });
      }

      const newStart = new Date(session.start_time).getTime();
      const newEnd = new Date(session.end_time).getTime();

      // --- Check for duplicate booking ---
      const duplicate = await BookingSessionModel.query(
        `SELECT id FROM bookings WHERE user_id = ? AND session_id = ? AND deleted = 0`,
        [userId, sessionId]
      );

      if (duplicate?.length) {
        return sendResponse(409, { status: "Already Booked", message: "This user is already booked into this session." });
      }

      // --- 30-Minute Buffer Check ---
      const bufferMinutes = 30;
      const bufferMs = bufferMinutes * 60 * 1000;

      const userBookings = await BookingSessionModel.getUserBookingsTime(userId) || [];

      console.log("🕒 [Validate] Checking booking conflicts", {
        userId,
        bufferMinutes,
        newSession: { start: newStart, end: newEnd },
        existingCount: userBookings.length
      });

      const conflict = userBookings.some(b => {
        if (b.session_id === sessionId) return false; // skip same session
        const existingStart = new Date(b.start_time).getTime();
        const existingEnd = new Date(b.end_time).getTime();
        return (newStart - bufferMs < existingEnd) && (newEnd + bufferMs > existingStart);
      });

      if (conflict) {
        return sendResponse(409, {
          status: "Time Conflict",
          message: `This user already has another booking within ${bufferMinutes} minutes of this session.`
        });
      }

      // --- Confirm booking for admin ---
      await BookingSessionModel.ConfirmAdminBooking(userId, sessionId);

      console.log(`✅ Admin booking confirmed for user ${userId} in session ${sessionId}`);
      return sendResponse(200, { status: "Success", message: "Booking confirmed successfully!" });

    } catch (err) {
      console.error("❌ Error in admin confirm booking:", err);
      return sendResponse(500, { status: "Error", message: err.message });
    }
  }
);


    // --- List bookings by session ---
     /**
     * GET /:id/list
     * Fetches and lists all bookings for a given session.
     * 
     * @param {express.Request} req - Request object containing session ID in params.
     * @param {express.Response} res - Response object returning JSON list of bookings.
     * @returns {Promise<void>} JSON response with session bookings or error.
     */
    this.routes.get("/:id/list", AuthenticationController.restrict(["admin"]), async (req, res) => {
      // Logic inside route handler
      const sessionId = Number(req.params.id);
      try {
        const allBookings = await BookingSessionModel.getAllWithDetails();
        const sessionBookings = allBookings.filter(b => b.session?.id === sessionId);
        res.json(sessionBookings);
      } catch (err) {
        console.error("❌ List bookings error:", err);
        res.status(500).json({ error: err.message });
      }
    });
  }

  /**
   * Cancel a booking by ID.
   * Checks if the user is authorized and then cancels the booking.
   * @param {express.Request} req - Express request object containing params and session data
   * @param {express.Response} res - Express response object for sending back status or rendering views
   * @returns {Promise<void>} Renders a status page indicating success or failure
   */
  static async cancelBooking(req, res) {
    try {
      const bookingId = Number(req.params.bookingId);
      const sessionUser = req.session.user;
      if (!sessionUser) throw new Error("You must be logged in to cancel a booking.");
      const isAdmin = sessionUser.role === "admin";
      const userId = sessionUser.id;

      const sessionId = await BookingSessionModel.cancelBooking(bookingId, userId, isAdmin);
      if (!sessionId) {
        return res.status(404).render("status", {
          status: "Error",
          message: "Booking not found or already cancelled.",
          user: req.session.user,
          showBack: true
        });
      }

      res.render("status", {
        status: "Cancelled",
        message: "Booking successfully cancelled.",
        user: req.session.user,
        showBack: true,
        redirectTo: `/admin/bookings`,
        backLabel: "Back"
      });

    } catch (err) {
      console.error("❌ cancelBooking error:", err);
      res.status(403).render("status", {
        status: "Error",
        message: err.message,
        user: req.session.user,
        showBack: true
      });
    }
  }

  /**
   * Render the admin bookings page with all sessions, users, and bookings.
   * Applies filters from query parameters and maps bookings to sessions.
   * @param {express.Request} req - Express request object containing query parameters and session data
   * @param {express.Response} res - Express response object for rendering the bookings page
   * @returns {Promise<void>} Renders the admin bookings page or an error status page
   */
  static async renderPage(req, res) {
  try {
    const filters = {
      startDate: req.query.start_date || "",
      endDate: req.query.end_date || "",
      locationId: req.query.locationId || "",
      activityId: req.query.activityId || "",
      trainerId: req.query.trainerId || ""
    };

    const [allUsers, activities, locations, trainers, sessions, allBookings] = await Promise.all([
      UserModel.getAll(),
      ActivityModel.getAll(),
      LocationModel.getAll(),
      UserModel.getAll(), // trainers
      SessionModel.getAll(filters),
      BookingSessionModel.getAllWithDetails()
    ]);

    // ✅ Keep only members
    const users = allUsers.filter(u => u.role === "member");

    // Map bookings by session
    const bookingsBySession = {};
    for (const b of allBookings) {
      const sid = b.session?.id;
      if (!sid) continue;
      bookingsBySession[sid] = bookingsBySession[sid] || [];
      bookingsBySession[sid].push(b);
    }

    const sessionsWithBookings = sessions.map(s => {
      const sid = Number(s.id);
      const sessionBookings = bookingsBySession[sid] || [];
      return {
        ...s,
        bookings: sessionBookings,
        capacity_left: Number(s.max_capacity ?? 0)
      };
    });

    res.render("admin-booking.ejs", {     
      users,
      activities,
      locations,
      trainers,
      filters,
      sessions: sessionsWithBookings,
      sessionUserId: req.session.user?.id || null,
      authenticatedUser: req.session.user || null
    });

  } catch (err) {
    console.error("❌ renderPage error:", err);
    res.render("status", {
      status: "Error",
      message: err.message,
      user: req.session.user,
      showBack: true
    });
  }
}

}
