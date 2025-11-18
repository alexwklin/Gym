import express from "express";
import { DateTime } from "luxon";
import { APIAuthenticationController } from "./APIAuthenticationController.mjs";
import { BookingModel } from "../../models/BookingModel.mjs";
import { BookingSessionModel } from "../../models/BookingSessionModel.mjs";

export class APIBookingController {
  static routes = express.Router();

  static {
    // Create
    this.routes.post("/", APIAuthenticationController.restrict("member"), this.createBooking);

    // Get all bookings for authenticated user
    this.routes.get("/me", APIAuthenticationController.restrict("member"), this.getMyBookings);

    // Export current user's bookings as XML
    this.routes.get("/me/xml", APIAuthenticationController.restrict("member"), this.exportMyBookingsXML);

    // Get by ID
    this.routes.get("/:id", this.getBookingById);

    // Delete
    this.routes.delete("/:id", APIAuthenticationController.restrict("member"), this.deleteBooking);
  }

  // ---------- Create Booking ----------
  /**
   * @openapi
   * /api/booking:
   *   post:
   *     summary: Create a new booking for the authenticated user
   *     description: Allows a member to create a new booking for a specific session.
   *     tags:
   *       - Booking
   *     security:
   *       - ApiKey: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - sessionId
   *             properties:
   *               sessionId:
   *                 type: integer
   *                 example: 10
   *     responses:
   *       200:
   *         description: Booking created successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 bookingId:
   *                   type: integer
   *                   example: 12
   *                 message:
   *                   type: string
   *                   example: "Booking created successfully"
   *       400:
   *         description: Invalid or missing sessionId
   *         $ref: "#/components/responses/Error"
   *       401:
   *         $ref: "#/components/responses/Unauthorized"
   *       409:
   *         $ref: "#/components/responses/Conflict"
   *       500:
   *         $ref: "#/components/responses/Error"
   */
  
// ---------- Create Booking ----------
static async createBooking(req, res) {
  try {
    const userId = req.authenticatedUser.id;
    const sessionId = parseInt(req.body.sessionId, 10);

    if (!sessionId || isNaN(sessionId)) {
      return res.status(400).json({ message: "sessionId is required and must be a number" });
    }

    // ✅ 1. Check for duplicate booking
    const existingBooking = await BookingModel.findBooking(userId, sessionId);
    if (existingBooking) {
      return res.status(409).json({
        message: "⚠️ You already have a booking for this session.",
        conflictType: "duplicate"
      });
    }

    // ✅ 2. Load target session times
    const session = await BookingSessionModel.getById(sessionId);
    if (!session) {
      return res.status(404).json({ message: "Session not found" });
    }

    // ✅ 3. Retrieve user's existing bookings (with session times)
    const userBookings = await BookingModel.getUserBookingsTime(userId);
    const bufferMinutes = 30;
    const bufferMs = bufferMinutes * 60 * 1000;

    console.log("🕒 [Validate] Checking booking conflicts", {
      userId,
      bufferMinutes,
      newSession: {
        start: session.start_time ?? session.startTime ?? session.start,
        end: session.end_time ?? session.endTime ?? session.end,
      },
      existingCount: userBookings.length
    });

    // --- Helper utilities ---
    const getField = (obj, ...names) => {
      for (const name of names) {
        if (!obj) continue;
        if (name.includes(".")) {
          const parts = name.split(".");
          let cur = obj;
          for (const p of parts) cur = cur?.[p];
          if (cur !== undefined) return cur;
        } else if (Object.prototype.hasOwnProperty.call(obj, name)) {
          return obj[name];
        }
      }
      return undefined;
    };

    const toMs = (val, label) => {
      if (val instanceof Date) return val.getTime();
      if (typeof val === "number") return val;
      if (typeof val === "string") {
        let s = val.trim();
        if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(s)) s = s.replace(" ", "T");
        const d = new Date(s);
        const ms = d.getTime();
        console.log(`🕒 [Parse] ${label}`, { input: val, ms, iso: d.toISOString() });
        return ms;
      }
      console.warn(`⚠️ [Parse] ${label} unsupported`, val);
      return NaN;
    };

    const newStartMs = toMs(session.start_time ?? session.startTime, "newStart");
    const newEndMs = toMs(session.end_time ?? session.endTime, "newEnd");

    if (!isFinite(newStartMs) || !isFinite(newEndMs)) {
      console.error("❌ Invalid session times", { newStartMs, newEndMs });
      return res.status(400).json({ message: "Invalid session time data" });
    }

    // ✅ 4. Loop through user’s existing bookings and check for time conflicts
    let conflict = null;
    for (const b of userBookings) {
      const existingStartMs = toMs(
        getField(b, "start_time", "s.start_time", "session.start_time"),
        "existingStart"
      );
      const existingEndMs = toMs(
        getField(b, "end_time", "s.end_time", "session.end_time"),
        "existingEnd"
      );

      if (!isFinite(existingStartMs) || !isFinite(existingEndMs)) continue;

      const overlaps = newStartMs < existingEndMs && newEndMs > existingStartMs;
      const gapBeforeMs = newStartMs - existingEndMs;
      const gapAfterMs = existingStartMs - newEndMs;

      const endsTooClose = gapBeforeMs >= 0 && gapBeforeMs < bufferMs;
      const startsTooClose = gapAfterMs >= 0 && gapAfterMs < bufferMs;

      if (overlaps || endsTooClose || startsTooClose) {
        conflict = { existingStartMs, existingEndMs };
        break;
      }
    }

    if (conflict) {
      console.warn("⛔ Booking rejected — time conflict detected", conflict);
      return res.status(409).json({
        message: `⚠️ You have another booking within ${bufferMinutes} minutes of this session.`,
        conflictType: "time-buffer",
        conflict
      });
    }

    // ✅ 5. Proceed to create booking
    const bookingId = await BookingModel.createBooking(userId, sessionId);
    if (!bookingId || typeof bookingId !== "number") {
      throw new Error("Booking creation failed");
    }

    res.status(200).json({
      bookingId,
      message: "Booking created successfully"
    });
  } catch (error) {
    console.error("❌ createBooking error:", error);
    res.status(500).json({
      message: "Unexpected error occurred",
      errors: [error.message || error]
    });
  }
}

  // ---------- Delete Booking ----------
  /**
   * @openapi
   * /api/booking/{id}:
   *   delete:
   *     summary: Cancel a booking by ID
   *     description: Cancels a booking if it belongs to the authenticated user, or if the user is an admin.
   *     tags:
   *       - Booking
   *     security:
   *       - ApiKey: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: integer
   *         description: Booking ID
   *     responses:
   *       200:
   *         $ref: "#/components/responses/Deleted"
   *       400:
   *         description: Invalid booking ID
   *         $ref: "#/components/responses/Error"
   *       401:
   *         $ref: "#/components/responses/Unauthorized"
   *       404:
   *         $ref: "#/components/responses/NotFound"
   *       500:
   *         $ref: "#/components/responses/Error"
   */
  static async deleteBooking(req, res) {
    try {
      const bookingId = parseInt(req.params.id, 10);
      const userId = req.authenticatedUser.id;
      const isAdmin = req.authenticatedUser.role === "admin";

      if (!bookingId || isNaN(bookingId)) {
        return res.status(400).json({ message: "Invalid booking ID" });
      }

      const success = await BookingModel.cancelBooking(bookingId, userId, isAdmin);
      if (!success) {
        return res.status(404).json({ message: "Booking not found or you are not allowed to cancel it" });
      }

      res.status(200).json({ message: "Booking cancelled successfully" });
    } catch (error) {
      console.error("❌ deleteBooking error:", error);
      res.status(500).json({
        message: "Unexpected error occurred",
        errors: [error.message || error]
      });
    }
  }

  // ---------- Get Booking by ID ----------
  /**
   * @openapi
   * /api/booking/{id}:
   *   get:
   *     summary: Get booking by Session ID
   *     description: Returns details for a specific booking by ID.
   *     tags:
   *       - Booking
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: integer
   *         description: Session ID
   *     responses:
   *       200:
   *         description: Booking details
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Booking"
   *       404:
   *         $ref: "#/components/responses/NotFound"
   *       500:
   *         $ref: "#/components/responses/Error"
   */
  static async getBookingById(req, res) {
    try {
      const booking = await BookingModel.getById(req.params.id);
      if (!booking) {
        return res.status(404).json({ message: "Booking not found" });
      }
      res.status(200).json(booking);
    } catch (error) {
      res.status(500).json({
        message: "Failed to load booking",
        errors: [error.message || error]
      });
    }
  }

  
 // ---------- Get all bookings for the current user ----------
/**
 * @openapi
 * /api/booking/me:
 *   get:
 *     summary: Get all bookings for the authenticated user
 *     description: Returns a list of bookings for the currently authenticated user, including session details. Optional filters are supported.
 *     tags:
 *       - Booking
 *     security:
 *       - ApiKey: []
 *     parameters:
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Return bookings starting on or after this date (YYYY-MM-DD)
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Return bookings starting on or before this date (YYYY-MM-DD)
 *       - in: query
 *         name: activity
 *         schema:
 *           type: integer
 *         description: Filter bookings by activity ID
 *       - in: query
 *         name: trainer
 *         schema:
 *           type: integer
 *         description: Filter bookings by trainer ID
 *     responses:
 *       200:
 *         description: A list of the user's bookings
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/UserBooking'
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/Error"
 */

static async getMyBookings(req, res) {
    try {
        // ✅ Accept either property (depending on which your middleware attaches)
        const user = req.authenticatedUser || req.user;
        console.log("👤 Authenticated user source:",
            req.authenticatedUser ? "req.authenticatedUser" :
            req.user ? "req.user" : "none"
        );
        console.log("👤 Authenticated user object:", user);

        if (!user) {
            console.error("🚫 No authenticated user found in request.");
            return res.status(401).json({ message: "Authentication required" });
        }

        const filters = {
            start_date: req.query.start_date,
            end_date: req.query.end_date,
            activity: req.query.activity,
            trainer: req.query.trainer
        };
        console.log("🔎 Filters:", filters);

        // ✅ Query bookings for this user
        const rows = await BookingModel.getUserBookings(user.id, filters);
        console.log("📥 [BookingModel] Raw DB rows count:", rows.length);
        if (rows.length) console.log("📥 [BookingModel] Sample first row:", rows[0]);

        // ✅ Flatten nested structure (b, s, a, l, u)
        const flattened = rows.map((r, i) => {
            console.log(`🔧 [Flatten #${i}] Original:`, r);
            return {
                booking_id: r.b?.booking_id ?? null,
                booking_created: r.b?.booking_created ?? null,
                session_id: r.s?.session_id ?? null,
                start_time: r.s?.start_time ?? null,
                end_time: r.s?.end_time ?? null,
                capacity: r.s?.capacity ?? 0,
                activity_name: r.a?.activity_name ?? "",
                location_center: r.l?.location_center ?? "",
                location_room: r.l?.location_room ?? "",
                trainer_first_name: r.u?.trainer_first_name ?? "",
                trainer_last_name: r.u?.trainer_last_name ?? ""
            };
        });

        console.log("📦 [Controller] Flattened sample:", flattened[0]);

        // ✅ Convert to Brisbane timezone using Luxon
        const { DateTime } = await import("luxon");

        const formattedBookings = flattened.map((row, i) => {
            const startLocal = row.start_time
    ? DateTime.fromSQL(row.start_time, { zone: "Australia/Brisbane" })
        .toFormat("yyyy-MM-dd HH:mm")
    : null;
const endLocal = row.end_time
    ? DateTime.fromSQL(row.end_time, { zone: "Australia/Brisbane" })
        .toFormat("yyyy-MM-dd HH:mm")
    : null;
const createdLocal = row.booking_created
    ? DateTime.fromSQL(row.booking_created, { zone: "Australia/Brisbane" })
        .toFormat("yyyy-MM-dd HH:mm")
    : null;


            console.log(`🕒 [Convert #${i}] start: ${startLocal}, end: ${endLocal}, created: ${createdLocal}`);

            return {
                id: row.booking_id,
                created: createdLocal,
                session: {
                    id: row.session_id,
                    start_time: startLocal,
                    end_time: endLocal,
                    capacity: row.capacity,
                    activity_name: row.activity_name,
                    location_center: row.location_center,
                    location_room: row.location_room,
                    trainer_first_name: row.trainer_first_name,
                    trainer_last_name: row.trainer_last_name
                }
            };
        });

        console.log("🎯 [Controller] Final formattedBookings sample:", formattedBookings[0]);
        return res.status(200).json(formattedBookings);
    } catch (error) {
        console.error("❌ [Controller] Error in getMyBookings:", error);
        return res.status(500).json({
            message: "Internal Server Error",
            error: error.toString()
        });
    }
}

 // ---------- Export user bookings in XML ----------
/**
 * @openapi
 * /api/booking/me/xml:
 *   get:
 *     summary: Export bookings for the authenticated user in XML
 *     description: Returns a list of the user's bookings in XML format, including detailed session information.
 *     tags:
 *       - Booking
 *     security:
 *       - ApiKey: []
 *     parameters:
 *       - name: start_date
 *         in: query
 *         description: Return bookings starting on or after this date (YYYY-MM-DD)
 *         schema:
 *           type: string
 *           format: date
 *       - name: end_date
 *         in: query
 *         description: Return bookings starting on or before this date (YYYY-MM-DD)
 *         schema:
 *           type: string
 *           format: date
 *       - name: activity
 *         in: query
 *         description: Filter bookings by activity ID
 *         schema:
 *           type: integer
 *       - name: trainer
 *         in: query
 *         description: Filter bookings by trainer ID
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Bookings exported as XML
 *         content:
 *           application/xml:
 *             schema:
 *               type: object
 *               xml:
 *                 name: bookings
 *               properties:
 *                 booking:
 *                   type: array
 *                   xml:
 *                     name: booking
 *                     wrapped: true
 *                   items:
 *                     type: object
 *                     xml:
 *                       name: booking
 *                     properties:
 *                       id:
 *                         type: integer
 *                         xml:
 *                           attribute: true
 *                       user_id:
 *                         type: integer
 *                       user_first_name:
 *                         type: string
 *                       user_last_name:
 *                         type: string
 *                       created:
 *                         type: string
 *                         format: date-time
 *                       session:
 *                         type: object
 *                         xml:
 *                           name: session
 *                         properties:
 *                           id:
 *                             type: integer
 *                             xml:
 *                               attribute: true
 *                           start_time:
 *                             type: string
 *                             format: date-time
 *                           end_time:
 *                             type: string
 *                             format: date-time
 *                           capacity:
 *                             type: integer
 *                           activity_name:
 *                             type: string
 *                           location_center:
 *                             type: string
 *                           location_room:
 *                             type: string
 *                           trainer_first_name:
 *                             type: string
 *                           trainer_last_name:
 *                             type: string
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/Error"
 */

static async exportMyBookingsXML(req, res) {
    try {
        const user = req.authenticatedUser;

        console.log(
            "👤 Authenticated user source:",
            req.authenticatedUser ? "req.authenticatedUser" :
            req.user ? "req.user" : "none"
        );
        console.log("👤 Authenticated user object:", user);

        if (!user) {
            console.error("🚫 No authenticated user found in request.");
            return res.status(401).json({ message: "Authentication required" });
        }

        const filters = {
            start_date: req.query.start_date,
            end_date: req.query.end_date,
            activity: req.query.activity,
            trainer: req.query.trainer
        };

        const bookings = await BookingModel.getUserBookings(user.id, filters);

        if (!bookings || !bookings.length) {
            console.log(`📭 No bookings found for user ${user.id}`);
        }

        // ✅ Format bookings for template
        const formattedBookings = bookings.map(r => ({
            bookingId: r?.b?.booking_id,
            created: r?.b?.booking_created,
            userId: user.id,
            userFirstName: user.firstName,
            userLastName: user.lastName,
            session: {
                sessionId: r?.s?.session_id,
                startTime: r?.s?.start_time,
                endTime: r?.s?.end_time,
                activityName: r?.a?.activity_name,
                trainerFirstName: r?.u?.trainer_first_name,
                trainerLastName: r?.u?.trainer_last_name,
                locationCenter: r?.l?.location_center,
                locationRoom: r?.l?.location_room,
                capacity: r?.s?.capacity
            }
        }));

        res.set("Content-Type", "text/xml");
        res.set(
            "Content-Disposition",
            `attachment; filename="user_${user.id}_bookings.xml"`
        );

        // Render XML using EJS template
        res.status(200).render("xml/bookings.xml.ejs", {
            bookings: formattedBookings,
            exportDate: new Date().toISOString().slice(0, 10) // e.g., 2025-11-18
        });

    } catch (error) {
        console.error("❌ [Controller] Error exporting bookings XML:", error);
        res.status(500).json({
            message: "Failed to export bookings XML",
            errors: [error.message || error]
        });
    }
}


}
