import { Router } from "express";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { BookingModel } from "../models/BookingModel.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";
import { TrainerModel } from "../models/TrainerModel.mjs";

/**
 * Controller for managing bookings for both members and admins.
 * 
 * This controller handles:
 * - Rendering booking confirmation pages
 * - Confirming bookings
 * - Cancelling bookings
 * - Viewing booking management pages
 */
export class BookingController {

  /**
   * Express Router instance for all booking-related routes.
   * @type {import("express").Router}
   */
  static routes = Router();

  /**
   * The routes defined by teh BookingController
   */
  static {
    // Render booking confirmation page (members only)
    this.routes.get(
      "/render",
      AuthenticationController.restrict(["member", "admin"]),
      this.renderBooking.bind(this)
    );

    // Confirm a booking (members only)
    this.routes.post(
      "/confirm",
      AuthenticationController.restrict(["member", "admin"]),
      this.confirmBooking.bind(this)
    );

    // Cancel a booking (members/admin)
    this.routes.post(
      "/cancel/:id",
      AuthenticationController.restrict(["member", "admin"]),
      this.cancelBooking.bind(this)
    );

    // View bookings (members: own, admin: all)
    this.routes.get(
      "/manage",
      AuthenticationController.restrict(["member", "admin"]),
      this.viewBookings.bind(this)
    );
  }

/**
   * Render the booking confirmation page for a given session.
   * Validates session ID and loads session details for display.
   *
   * @param {import("express").Request} req - Express request object containing query params.
   * @param {import("express").Response} res - Express response object to render the view.
   * @returns {Promise<void>}
   */

  static async renderBooking(req, res) {
    try {
      const sessionId = Number(req.query.sessionId);
      if (!sessionId || isNaN(sessionId)) {
        return res.status(400).render("status", {
          status: "Invalid Session",
          message: "Session ID is missing or invalid.",
          user: req.session.user,
          showBack: true
        });
      }

      const session = await BookingModel.getById(sessionId);
      if (!session) {
        return res.status(404).render("status", {
          status: "Not Found",
          message: "Session not found.",
          user: req.session.user,
          showBack: true
        });
      }

      res.render("booking-confirmation", {
        sessionId,
        sessionDate: session.start_time ? new Date(session.start_time) : null,
        startTime: session.start_time
          ? new Date(session.start_time).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "Invalid Date",
        endTime: session.end_time
          ? new Date(session.end_time).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "Invalid Date",
        activity: { name: session.activity_name || "(No activity)", description: session.activity_description || "" },
        location: { center: session.location_center || "(No location)", room: session.location_room || "" },
        trainer: { firstName: session.trainer_first_name || "(No trainer)", lastName: session.trainer_last_name || "" },
        capacityLeft: Number(session.max_capacity ?? 0),
        user: req.session.user
      });
    } catch (err) {
      console.error("❌ Error rendering booking confirmation:", err);
      res.status(500).render("status", {
        status: "Error",
        message: "Could not load booking page.",
        user: req.session.user,
        showBack: true
      });
    }
  }

  /**
   * Confirm a booking for a session after performing various checks:
   * - Validate user and session
   * - Ensure session has available capacity
   * - Check for duplicate bookings
   * - Prevent overlapping or conflicting bookings within 30 minutes
   * 
   * @param {import("express").Request} req - Express request containing booking data.
   * @param {import("express").Response} res - Express response to send back status or confirmation page.
   * @returns {Promise<void>}
   */
  
  static async confirmBooking(req, res) {
  try {
    // ✅ Support both flows: normal user & admin
    const userId = req.body.userId || (req.session.user ? req.session.user.id : null);
    const sessionId = Number(req.body.sessionId || req.params.sessionId);

    if (!userId || isNaN(userId)) {
      return res.status(400).render("status", {
        status: "Invalid User",
        message: "User ID is missing or invalid.",
        user: req.session.user,
        showBack: true
      });
    }

    if (!sessionId || isNaN(sessionId)) {
      return res.status(400).render("status", {
        status: "Invalid Session",
        message: "Session ID is invalid.",
        user: req.session.user,
        showBack: true
      });
    }

    // ... rest of booking validation logic ...


      const session = await BookingModel.getById(sessionId);
      if (!session) {
        return res.status(404).render("status", {
          status: "Not Found",
          message: "Session not found.",
          user: req.session.user,
          showBack: true
        });
      }

      // Check capacity
      if (session.max_capacity <= 0) {
        return res.status(409).render("status", {
          status: "Session Full",
          message: "No spots left for this session.",
          user: req.session.user,
          showBack: true
        });
      }

      // Already booked?
      const existingBooking = await BookingModel.findBooking(userId, sessionId);
      if (existingBooking) {
        return res.status(409).render("status", {
          status: "Already Booked.",
          message: "No need to book again.",
          user: req.session.user,
           showBack: true,
           redirectTo: `/sessions`, 
           backLabel: "Close"       
        });
      }


// --- Robust time conflict check with 30-minute buffer + detailed logging ---
const bufferMinutes = 30;
const bufferMs = bufferMinutes * 60 * 1000;

const userBookings = (await BookingModel.getUserBookingsTime(userId)) || [];
console.log("🕒 [Validate] Checking booking conflicts", {
  userId,
  bufferMinutes,
  newSession: { start: session.start_time ?? session.startTime ?? session.start, end: session.end_time ?? session.endTime ?? session.end },
  existingCount: userBookings.length
});

// helper: try many common property names / nested shapes
const getField = (obj, ...names) => {
  for (const name of names) {
    if (obj == null) continue;
    if (name.includes(".")) {
      // nested path like "s.start_time"
      const parts = name.split(".");
      let cur = obj;
      for (const p of parts) {
        if (cur == null) { cur = undefined; break; }
        cur = cur[p];
      }
      if (cur !== undefined) return cur;
    } else {
      if (Object.prototype.hasOwnProperty.call(obj, name)) return obj[name];
    }
  }
  return undefined;
};

const getBookingId = (b) => getField(b, "id", "booking_id", "bookingId", "s.id", "s.booking_id", "s.bookingId");

// normalised parser: handles Date, number, or "YYYY-MM-DD HH:mm:ss" strings
const toMs = (val, label) => {
  if (val instanceof Date) {
    const ms = val.getTime();
    console.log(`🕒 [Parse] ${label} is Date`, { ms, iso: val.toISOString() });
    return ms;
  }
  if (typeof val === "number") {
    console.log(`🕒 [Parse] ${label} is number`, { ms: val, iso: new Date(val).toISOString() });
    return val;
  }
  if (typeof val === "string") {
    let s = val.trim();
    // Normalize "YYYY-MM-DD HH:mm:ss" -> "YYYY-MM-DDTHH:mm:ss" so Date parsing is consistent
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) s = s.replace(" ", "T");
    const d = new Date(s);
    const ms = d.getTime();
    console.log(`🕒 [Parse] ${label} from string`, { input: val, normalized: s, ms, iso: isFinite(ms) ? d.toISOString() : null });
    return ms;
  }
  console.warn(`⚠️ [Parse] ${label} unsupported type`, { type: typeof val, value: val });
  return NaN;
};

// parse new session times (support multiple field names)
const newStartRaw = session.start_time ?? session.startTime ?? session.start;
const newEndRaw   = session.end_time   ?? session.endTime   ?? session.end;
const newStartMs = toMs(newStartRaw, "newStart");
const newEndMs   = toMs(newEndRaw,   "newEnd");

if (!isFinite(newStartMs) || !isFinite(newEndMs)) {
  console.error("❌ [Validate] New session has invalid times", { newStartRaw, newEndRaw, newStartMs, newEndMs });
  return res.status(400).render("status", {
    status: "Invalid time",
    message: "The selected session time is invalid. Please try again.",
    user: req.session.user,
    showBack: true,
    redirectTo: `/sessions`, 
    backLabel: "Close"
  });
}

let conflictFound = null;

for (const b of userBookings) {
  // Try many common names / nested shapes for start/end
  const startVal = getField(b,
    "start_time", "startTime", "start", "s.start_time", "s.startTime", "s.start", "session_start", "start_dt"
  );
  const endVal = getField(b,
    "end_time", "endTime", "end", "s.end_time", "s.endTime", "s.end", "session_end", "end_dt"
  );

  const bookingId = getBookingId(b);

  if (startVal === undefined && endVal === undefined) {
    // log the full booking object so you can inspect the real shape
    console.warn("⚠️ [Validate] Could not find start/end fields for booking — skipping. Inspect object:", { bookingId, bookingObject: b });
    continue; // skip malformed / unexpected shape
  }

  const existingStartMs = toMs(startVal, `booking#${bookingId}-start`);
  const existingEndMs   = toMs(endVal,   `booking#${bookingId}-end`);

  if (!isFinite(existingStartMs) || !isFinite(existingEndMs)) {
    console.warn("⚠️ [Validate] Booking parsed to invalid timestamps — skipping", { bookingId, startVal, endVal, existingStartMs, existingEndMs });
    continue;
  }

  // Overlap check
  const overlaps = (newStartMs < existingEndMs) && (newEndMs > existingStartMs);

  // Positive gaps only: existing ends -> new starts, and new ends -> existing starts
  const gapBeforeMs = newStartMs - existingEndMs; // existing ends then new starts
  const gapAfterMs  = existingStartMs - newEndMs; // new ends then existing starts

  const endsTooClose   = gapBeforeMs >= 0 && gapBeforeMs < bufferMs; // existing ends less than 60m before new start
  const startsTooClose = gapAfterMs  >= 0 && gapAfterMs  < bufferMs; // existing starts less than 60m after new end

  console.log("🔎 [Compare] New vs Existing", {
    bookingId,
    overlaps,
    gapBeforeMin: (gapBeforeMs / 60000).toFixed(2),
    gapAfterMin:  (gapAfterMs  / 60000).toFixed(2),
    endsTooClose,
    startsTooClose,
    newStartISO: new Date(newStartMs).toISOString(),
    newEndISO:   new Date(newEndMs).toISOString(),
    existStartISO: new Date(existingStartMs).toISOString(),
    existEndISO:   new Date(existingEndMs).toISOString()
  });

  if (overlaps || endsTooClose || startsTooClose) {
    conflictFound = {
      bookingId,
      overlaps,
      endsTooClose,
      startsTooClose,
      gapBeforeMin: Math.round((gapBeforeMs / 60000) * 100) / 100,
      gapAfterMin:  Math.round((gapAfterMs  / 60000) * 100) / 100
    };
    break;
  }
}

if (conflictFound) {
  console.warn("⛔ [Validate] Conflict detected", conflictFound);
  return res.status(409).render("status", {
    status: "Conflict",
    message: conflictFound.overlaps
      ? "You already have another booking during this time."
      : "Bookings must be at least 30 minutes apart.",
    user: req.session.user,
    showBack: true,
    redirectTo: `/sessions`, 
    backLabel: "Close"
  });
}

console.log("✅ [Validate] No conflicts found for this booking.");
// --- end of conflict check ---


      // Create booking
      await BookingModel.createBooking(userId, sessionId);

      res.render("booking-confirmation", {
        sessionId,
        sessionDate: session.start_time ? new Date(session.start_time) : null,
        startTime: session.start_time
          ? new Date(session.start_time).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "Invalid Date",
        endTime: session.end_time
          ? new Date(session.end_time).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "Invalid Date",
        activity: { name: session.activity_name || "(No activity)", description: session.activity_description || "" },
        location: { center: session.location_center || "(No location)", room: session.location_room || "" },
        trainer: { firstName: session.trainer_first_name || "(No trainer)", lastName: session.trainer_last_name || "" },
        capacityLeft: session.max_capacity - 1,
        user: req.session.user,
        successMessage: "✅ Your booking has been confirmed successfully!"
      });
    } catch (err) {
      console.error("❌ Error confirming booking:", err);
      res.status(500).render("status", {
        status: "Error",
        message: "Could not confirm booking.",
        user: req.session.user,
        showBack: true
      });
    }
  }

  /**
   * Cancel a booking by ID.
   * - Members can only cancel their own bookings.
   * - Admins can cancel any booking.
   * 
   * @param {import("express").Request} req - Express request containing booking ID in URL params.
   * @param {import("express").Response} res - Express response for status or redirection.
   * @returns {Promise<void>}
   */

  static async cancelBooking(req, res) {
  try {
    const bookingId = Number(req.params.id);
    const user = req.session.user;

    if (!bookingId || isNaN(bookingId) || !user?.id) {
      return res.status(400).render("status", {
        status: "Invalid Request",
        message: "Booking ID or user is invalid.",
        user: req.session.user,
        showBack: true
      });
    }

    const success = await BookingModel.cancelBooking(
      bookingId,
      user.id,
      user.role === "admin"
    );

    if (!success) {
      return res.status(403).send("Not allowed to cancel this booking.");
    }

    // ✅ Preserve filters from query params
    const { activity, trainer, start_date, end_date } = req.query;

    const query = new URLSearchParams({
      activity: activity || "",
      trainer: trainer || "",
      start_date: start_date || "",
      end_date: end_date || ""
    }).toString();

    res.redirect(`/bookings/manage?${query}`);
  } catch (err) {
    console.error("❌ Error cancelling booking:", err);
    res.status(500).render("status", {
      status: "Error",
      message: "Could not cancel booking.",
      user: req.session.user,
      showBack: true
    });
  }
}

   /**
   * View bookings for the logged-in user or for all users (if admin).
   * Supports filters:
   * - Activity
   * - Trainer
   * - Date range (start_date, end_date)
   *
   * Preloads activities and trainers for dropdown filters.
   *
   * @param {import("express").Request} req - Express request object containing filters and session data.
   * @param {import("express").Response} res - Express response to render booking management view.
   * @returns {Promise<void>}
   */
  static async viewBookings(req, res) {
    try {
      // ✅ Check if user is logged in
      if (!req.session || !req.session.user) {
        console.warn("⚠️ User not authenticated");
        return res.redirect("/login");
      }
  
      const user = req.session.user; // logged-in user
      const userId = user.id;
  
      console.log("📌 viewBookings called for user:", user.id, "role:", user.role);
  
      const { activity, trainer, start_date, end_date } = req.query;
      console.log("🔍 Filters received:", { activity, trainer, start_date, end_date });
  
      // Always preload filter dropdown data (same as SessionController)
      const [activities, trainers] = await Promise.all([
        ActivityModel.getAll(),
        TrainerModel.getAll(),
      ]);
      console.log(`📌 Loaded ${activities.length} activities and ${trainers.length} trainers`);
  
      // Build base SQL with joins
      let sql = `
        SELECT 
          b.id AS booking_id,
          s.id AS session_id,
          s.start_time, s.end_time, s.max_capacity,
          a.id AS activity_id, a.name AS activity_name, a.description AS activity_description,
          l.center AS location_center, l.room AS location_room,
          t.id AS trainer_id, t.first_name AS trainer_first_name, t.last_name AS trainer_last_name
        FROM bookings b
        JOIN sessions s ON b.session_id = s.id
        JOIN activities a ON s.activity_id = a.id
        JOIN locations l ON s.location_id = l.id
        JOIN users t ON s.trainer_id = t.id
        WHERE b.user_id = ? AND b.deleted = 0
      `;
  
      const params = [userId];
  
      // Apply filters
      if (activity) {
        sql += " AND a.id = ?";
        params.push(activity);
        console.log("🔹 Filtering by activity:", activity);
      }
      if (trainer) {
        sql += " AND t.id = ?";
        params.push(trainer);
        console.log("🔹 Filtering by trainer:", trainer);
      }
      if (start_date) {
        sql += " AND DATE(s.start_time) >= ?";
        params.push(start_date);
        console.log("🔹 Filtering from date:", start_date);
      }
      if (end_date) {
        sql += " AND DATE(s.start_time) <= ?";
        params.push(end_date);
        console.log("🔹 Filtering to date:", end_date);
      }
  
      // Default: only show today + future sessions unless user searched past
      // Apply default future filter ONLY if no filters are used
if (!activity && !trainer && !start_date && !end_date) {
  sql += " AND DATE(s.start_time) >= CURDATE()";
  console.log("🔹 Default filter: show today and future sessions (no filters applied)");
}
  
      sql += " ORDER BY s.start_time ASC";
      console.log("🔗 SQL Query:", sql, "Params:", params);
  
      // Fetch raw bookings
      const bookingsRaw = await BookingModel.query(sql, params);
      console.log("📌 Bookings fetched:", bookingsRaw.length);
      bookingsRaw.forEach((b, idx) => console.log(`Booking ${idx}:`, b));
  
      // Process results into proper structure for EJS
      const bookings = bookingsRaw.map((raw, idx) => {
        const s = raw.s || {};
        const a = raw.a || {};
        const t = raw.t || {};
        const l = raw.l || {};
        const b = raw.b || {};
  
        const startDateObj = s.start_time ? new Date(s.start_time) : null;
        const endDateObj = s.end_time ? new Date(s.end_time) : null;
  
        const date_value = startDateObj
          ? `${startDateObj.getFullYear()}-${String(startDateObj.getMonth() + 1).padStart(2, "0")}-${String(startDateObj.getDate()).padStart(2, "0")}`
          : "";
  
        const start_display = startDateObj
          ? startDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "(No start)";
  
        const end_display = endDateObj
          ? endDateObj.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
          : "(No end)";
  
        const bookingObj = {
          booking_id: b.booking_id,
          session_id: s.session_id,
          start_time: s.start_time,
          end_time: s.end_time,
          maxCapacity: Number(s.max_capacity ?? 0),
          activity: {
            id: a.activity_id,
            name: a.activity_name || "(No activity)",
            description: a.activity_description || "",
          },
          trainer: {
            id: t.trainer_id,
            firstName: t.trainer_first_name || "",
            lastName: t.trainer_last_name || "",
          },
          location: {
            center: l.location_center || "(No location)",
            room: l.location_room || "",
          },
          date_value,
          start_display,
          end_display,
        };
  
        console.log(`🔹 Processed booking ${idx}:`, bookingObj);
        return bookingObj;
      });
  
      // Render the booking_management EJS with user, bookings, filters
      res.render("booking_management", {
        user,
        bookings,
        activities,
        trainers,
        filters: { activity, trainer, start_date, end_date },
      });
    } catch (err) {
      console.error("❌ Error in viewBookings:", err);
      res.status(500).send("Error loading bookings");
    }
  }
  
}
