import { DatabaseModel } from "./DatabaseModel.mjs";
import { BookingModel } from "./BookingModel.mjs";

/**
 * BookingSessionModel handles all database operations related to booking sessions,
 * including retrieving, creating, canceling, and managing bookings.
 * 
 * @extends DatabaseModel
 */
export class BookingSessionModel extends DatabaseModel {

  /**
   * Get a single session by ID including its related activity, trainer, and location details.
   *
   * @param {number} sessionId - The unique identifier of the session to retrieve.
   * @returns {Promise<Object|null>} A session object with details or null if not found.
   */
  static async getById(sessionId) {
    console.log("📌 BookingSessionModel.getById called with sessionId:", sessionId);

    const sql = `
      SELECT
        s.id, s.activity_id, s.trainer_id, s.location_id,
        s.start_time, s.end_time, s.max_capacity,
        a.name AS activity_name, a.description AS activity_description,
        l.center AS location_center, l.room AS location_room,
        u.first_name AS trainer_first_name, u.last_name AS trainer_last_name
      FROM sessions s
      JOIN activities a ON s.activity_id = a.id
      JOIN locations l ON s.location_id = l.id
      JOIN users u ON s.trainer_id = u.id
      WHERE s.id = ? AND s.deleted = 0
      LIMIT 1
    `;

    const rows = await this.query(sql, [sessionId]);
    console.log("📌 Booking Session Database returned rows:", rows);

    if (!rows || rows.length === 0) return null;

    const row = rows[0];
    const sessionData = {
      id: row.s?.id ?? row.id,
      activity_id: row.s?.activity_id ?? row.activity_id,
      trainer_id: row.s?.trainer_id ?? row.trainer_id,
      location_id: row.s?.location_id ?? row.location_id,
      start_time: row.s?.start_time ?? row.start_time,
      end_time: row.s?.end_time ?? row.end_time,
      max_capacity: row.s?.max_capacity ?? row.max_capacity,
      activity_name: row.a?.activity_name ?? row.activity_name,
      activity_description: row.a?.activity_description ?? row.activity_description,
      location_center: row.l?.location_center ?? row.location_center,
      location_room: row.l?.location_room ?? row.location_room,
      trainer_first_name: row.u?.trainer_first_name ?? row.trainer_first_name,
      trainer_last_name: row.u?.trainer_last_name ?? row.trainer_last_name
    };

    console.log("📌 Session data fetched from model:", sessionData);
    return sessionData;
  }

  /**
   * Create a booking for a given user and session.
   *
   * @param {number} userId - The ID of the user making the booking.
   * @param {number} sessionId - The ID of the session being booked.
   * @returns {Promise<void>} Resolves when booking is created or throws error if fails.
   */
  static async createBooking(userId, sessionId) {
    console.log(`📌 BookingSessionModel.createBooking called with userId: ${userId}, sessionId: ${sessionId}`);

    try {
      const sql = `INSERT INTO bookings (user_id, session_id) VALUES (?, ?)`;
      await this.query(sql, [userId, sessionId]);
      console.log(`✅ Booking inserted for user ${userId} in session ${sessionId}`);
    } catch (err) {
      console.error("❌ BookingSessionModel.createBooking failed:", {
        userId,
        sessionId,
        message: err.message,
        stack: err.stack
      });
      throw err;
    }
  }

  /**
   * Cancel an existing booking. Only admins or booking owners are authorized.
   *
   * @param {number} bookingId - The booking ID to cancel.
   * @param {number} userId - The user ID performing the cancellation.
   * @param {boolean} [isAdmin=false] - Flag indicating if the user is an admin.
   * @returns {Promise<boolean>} True if cancelled successfully, false if booking not found.
   */
  static async cancelBooking(bookingId, userId, isAdmin = false) {
    try {
      console.log(`📌 cancelBooking called with bookingId: ${bookingId}, userId: ${userId}, isAdmin: ${isAdmin}`);

      bookingId = parseInt(bookingId, 10);
      if (isNaN(bookingId)) throw new Error("❌ Invalid bookingId");

      const rows = await this.query(
        `SELECT b.id AS booking_id, b.user_id, b.session_id, b.deleted 
         FROM bookings b 
         WHERE b.id = ? AND b.deleted = 0`,
        [bookingId]
      );

      if (!rows || rows.length === 0) {
        console.warn(`⚠️ Booking ${bookingId} not found or already cancelled`);
        return false;
      }

      const bookingWrapper = rows[0];
      const booking = bookingWrapper.b || bookingWrapper; 
      console.log("🔹 Booking found:", booking);

      if (!isAdmin && booking.user_id !== userId) {
        console.warn(`⛔ User ${userId} not allowed to cancel booking ${booking.booking_id}`);
        throw new Error("⛔ You are not allowed to cancel this booking.");
      }

      await this.query(`UPDATE bookings SET deleted = 1 WHERE id = ?`, [booking.booking_id]);
      console.log(`🗑 Booking ${booking.booking_id} marked as deleted`);

      await this.query(`UPDATE sessions SET max_capacity = max_capacity + 1 WHERE id = ?`, [booking.session_id]);
      console.log(`🔹 Session ${booking.session_id} capacity incremented`);

      console.log(`✅ Booking ${booking.booking_id} cancelled successfully`);
      return true;

    } catch (err) {
      console.error("❌ Error in cancelBooking:", err.message);
      throw err;
    }
  }

  /**
   * Get all bookings with user, session, activity, and trainer details.
   *
   * @returns {Promise<Array>} Array of booking records.
   */
  static async getAllBookings() {
    console.log("📌 getAllBookings called");

    const sql = `
      SELECT 
        b.id AS booking_id,
        b.user_id,
        b.session_id,
        b.created_at,
        u.first_name AS user_first_name,
        u.last_name AS user_last_name,
        s.start_time, s.end_time, s.max_capacity,
        a.name AS activity_name,
        l.center AS location_center, l.room AS location_room,
        t.first_name AS trainer_first_name, t.last_name AS trainer_last_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN sessions s ON b.session_id = s.id
      JOIN activities a ON s.activity_id = a.id
      JOIN locations l ON s.location_id = l.id
      JOIN users t ON s.trainer_id = t.id
      WHERE b.deleted = 0
      ORDER BY s.start_time ASC
    `;
    return await this.query(sql);
  }

  /**
   * Get all bookings for a specific user with optional filters.
   *
   * @param {number} userId - The ID of the user.
   * @param {Object} [filters={}] - Optional filters for activity, trainer, and dates.
   * @returns {Promise<Array>} Array of structured user bookings.
   */
  static async getUserBookings(userId, filters = {}) {
    const { activity, trainer, start_date, end_date } = filters;

    let sql = `
      SELECT 
        b.id AS booking_id,
        s.id AS session_id,
        s.start_time,
        s.end_time,
        s.max_capacity AS capacity,
        a.name AS activity_name,
        l.center AS location_center,
        l.room AS location_room,
        u.first_name AS trainer_first_name,
        u.last_name AS trainer_last_name
      FROM bookings b
      JOIN sessions s ON b.session_id = s.id
      JOIN activities a ON s.activity_id = a.id
      JOIN locations l ON s.location_id = l.id
      JOIN users u ON s.trainer_id = u.id
      WHERE b.user_id = ? AND b.deleted = 0 AND s.deleted = 0
    `;

    const params = [userId];

    if (activity) {
      sql += " AND a.id = ?";
      params.push(activity);
    }
    if (trainer) {
      sql += " AND u.id = ?";
      params.push(trainer);
    }
    if (start_date) {
      sql += " AND DATE(s.start_time) >= ?";
      params.push(start_date);
    }
    if (end_date) {
      sql += " AND DATE(s.start_time) <= ?";
      params.push(end_date);
    }

    if (!start_date && !end_date) {
      sql += " AND DATE(s.start_time) >= CURDATE()";
    }

    sql += " ORDER BY s.start_time ASC";

    const [rows] = await pool.query(sql, params);

    return rows.map(r => ({
      id: r.booking_id,
      session: {
        id: r.session_id,
        start_time: r.start_time,
        end_time: r.end_time,
        capacity: r.capacity,
        activity_name: r.activity_name,
        location_center: r.location_center,
        location_room: r.location_room,
        trainer_first_name: r.trainer_first_name,
        trainer_last_name: r.trainer_last_name
      }
    }));
  }

  /**
   * Get all bookings with full details including users, sessions, activities, trainers, and locations.
   *
   * @returns {Promise<Array>} Array of structured booking objects with nested details.
   */
  static async getAllWithDetails() {
    console.log("📌 Running SQL query for all bookings with details...");

    const sql = `
      SELECT 
        b.id AS booking_id,
        b.created_at,
        u.id AS user_id, u.first_name AS user_first_name, u.last_name AS user_last_name, u.email AS user_email,
        s.id AS session_id, s.start_time, s.end_time, s.max_capacity, s.deleted AS session_deleted,
        a.id AS activity_id, a.name AS activity_name,
        l.id AS location_id, l.center AS location_center, l.room AS location_room,
        t.id AS trainer_id, t.first_name AS trainer_first_name, t.last_name AS trainer_last_name
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      LEFT JOIN sessions s ON b.session_id = s.id
      LEFT JOIN activities a ON s.activity_id = a.id
      LEFT JOIN locations l ON s.location_id = l.id
      LEFT JOIN users t ON s.trainer_id = t.id
      WHERE b.deleted = 0
      ORDER BY s.start_time ASC
    `;

    const rows = await this.query(sql);
    console.log(`📊 Query returned ${rows.length} rows`);

    function formatTime(datetimeStr) {
      if (!datetimeStr) return "(no time)";
      const dt = new Date(datetimeStr);
      if (isNaN(dt)) return "(no time)";
      return dt.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" });
    }

    return rows.map((r, index) => {
      const user = {
        id: r.u?.user_id ?? null,
        firstName: r.u?.user_first_name ?? "(No name)",
        lastName: r.u?.user_last_name ?? "",
        email: r.u?.user_email ?? "(No email)"
      };

      const session = r.s?.session_id
        ? {
            id: r.s.session_id,
            start_time: r.s.start_time ?? null,
            end_time: r.s.end_time ?? null,
            maxCapacity: r.s.max_capacity ?? 0,
            deleted: r.s.session_deleted ?? 0,
            start_display: formatTime(r.s.start_time),
            end_display: formatTime(r.s.end_time),
            activity: {
              id: r.a?.activity_id ?? null,
              name: r.a?.activity_name ?? "(No activity)"
            },
            location: {
              id: r.l?.location_id ?? null,
              center: r.l?.location_center ?? "(No location)",
              room: r.l?.location_room ?? ""
            },
            trainer: {
              id: r.t?.trainer_id ?? null,
              firstName: r.t?.trainer_first_name ?? "(No trainer)",
              lastName: r.t?.trainer_last_name ?? ""
            }
          }
        : {
            id: null,
            start_time: null,
            end_time: null,
            maxCapacity: 0,
            deleted: 0,
            start_display: "(no start)",
            end_display: "(no end)",
            activity: { id: null, name: "(No activity)" },
            location: { id: null, center: "(No location)", room: "" },
            trainer: { id: null, firstName: "(No trainer)", lastName: "" }
          };

      const bookingId = r.b?.booking_id ?? null;
      const createdAt = r.b?.created_at ?? null;

      console.log(`📝 Mapped Row ${index + 1}:`, { id: bookingId, created_at: createdAt, user, session });

      return {
        id: bookingId,
        created_at: createdAt,
        user,
        session
      };
    });
  }

  /**
   * Confirm an admin booking, bypassing capacity restrictions.
   *
   * @param {number} userId - The user ID for whom the booking is created.
   * @param {number} sessionId - The session ID being booked.
   * @returns {Promise<void>} Resolves when booking is confirmed.
   */
  static async ConfirmAdminBooking(userId, sessionId) {
    console.log(`📌 ConfirmAdminBooking called with userId: ${userId}, sessionId: ${sessionId}`);

    try {
      const spotsLeft = 999;
      await this.query(`INSERT INTO bookings (user_id, session_id) VALUES (?, ?)`, [userId, sessionId]);
      console.log(`✅ Admin booking confirmed for user ${userId} in session ${sessionId} (spots left: ${spotsLeft - 1})`);
    } catch (err) {
      console.error("❌ ConfirmAdminBooking failed:", {
        userId,
        sessionId,
        message: err.message,
        stack: err.stack
      });
      throw err;
    }
  }

  /**
   * Get the number of active (non-deleted) bookings for a given session.
   *
   * @param {number} sessionId - The session ID to check.
   * @returns {Promise<number>} Count of active bookings.
   */
  static async getActiveBookingCount(sessionId) {
    const sql = `SELECT COUNT(*) AS count FROM bookings WHERE session_id = ? AND deleted = 0`;
    const rows = await this.query(sql, [sessionId]);
    return rows?.[0]?.count ?? 0;
  }

  /**
 * Retrieves all session times for a user's active bookings,
 * ensuring data integrity and clear logging for debugging.
 *
 * @async
 * @param {number} userId - The ID of the user to check.
 * @returns {Promise<Array<{ session_id: number, start_time: Date, end_time: Date }>>}
 */
static async getUserBookingsTime(userId) {
  console.log("📌 BookingSessionModel.getUserBookingsTime called with userId:", userId);

  // Validate userId
  if (!userId || isNaN(userId)) {
    console.error("❌ Invalid userId provided to getUserBookingsTime:", userId);
    return [];
  }

  const sql = `
    SELECT 
      s.id AS session_id,
      s.start_time,
      s.end_time
    FROM bookings b
    INNER JOIN sessions s ON b.session_id = s.id
    WHERE 
      b.user_id = ? 
      AND b.deleted = 0
      AND s.deleted = 0
    ORDER BY s.start_time ASC
  `;

  try {
    const rows = await this.query(sql, [userId]);

    console.log("📌 Raw rows returned for conflict check:", JSON.stringify(rows, null, 2));
    console.log(`📊 Found ${rows.length} active bookings for userId ${userId}`);

    // Flatten nested rows if returned as { s: { ... } } by some DB wrappers
    const flattenedRows = rows.map(r => (r.s ? r.s : r));

    // Convert timestamps to Date objects and filter invalid entries
    const validRows = flattenedRows.reduce((acc, r, idx) => {
      const sessionId = Number(r.session_id);
      const startTime = new Date(r.start_time);
      const endTime = new Date(r.end_time);

      if (!sessionId || isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
        console.warn(
          `⚠️ Skipping row ${idx} due to invalid data:`,
          r
        );
        return acc;
      }

      acc.push({
        session_id: sessionId,
        start_time: startTime,
        end_time: endTime
      });

      return acc;
    }, []);

    console.log("📝 getUserBookingsTime final results:", validRows);

    return validRows;
  } catch (err) {
    console.error("❌ Database error in getUserBookingsTime:", err.message);
    return [];
  }
}

}
