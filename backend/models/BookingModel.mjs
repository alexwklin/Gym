import { DatabaseModel } from "./DatabaseModel.mjs";
import { DateTime } from "luxon";

/**
 * BookingModel manages all booking-related database operations.
 * Extends DatabaseModel to execute queries.
 */
export class BookingModel extends DatabaseModel {
  /**
   * Retrieves a single session by ID with activity, trainer, and location details.
   *
   * @async
   * @function getById
   * @param {number} sessionId - The ID of the session.
   * @returns {Promise<Object|null>} A session object with details, or null if not found.
   */
  static async getById(sessionId) {
    console.log("📌 BookingModel.getById called with sessionId:", sessionId);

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
   * Creates a booking for a user in a session and decrements the session capacity.
   *
   * @async
   * @function createBooking
   * @param {number} userId - The ID of the user making the booking.
   * @param {number} sessionId - The ID of the session being booked.
   * @returns {Promise<void>}
   */
 static async createBooking(userId, sessionId) {
    console.log(`📌 createBooking called with userId: ${userId}, sessionId: ${sessionId}`);

    await this.query(
      `UPDATE sessions SET max_capacity = max_capacity - 1 WHERE id = ? AND max_capacity > 0`,
      [sessionId]
    );

    const sql = `INSERT INTO bookings (user_id, session_id) VALUES (?, ?)`;
    const result = await this.query(sql, [userId, sessionId]);

    console.log(`✅ Booking inserted for user ${userId} in session ${sessionId} with id ${result.insertId}`);

    return result.insertId;
}


  /**
   * Cancels an existing booking (soft delete). Only allowed for the owner or admin.
   * Restores session capacity when cancelled.
   *
   * @async
   * @function cancelBooking
   * @param {number} bookingId - The booking ID.
   * @param {number} userId - The ID of the user attempting cancellation.
   * @param {boolean} [isAdmin=false] - Whether the user is an admin.
   * @returns {Promise<boolean>} True if cancelled, false if not found.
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
   * Retrieves all bookings with user, session, trainer, activity, and location details.
   * Intended for admin view.
   *
   * @async
   * @function getAllBookings
   * @returns {Promise<Object[]>} A list of bookings.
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
   * Retrieves all bookings with extended details (user, session, trainer, activity, location).
   *
   * @async
   * @function getAllWithDetails
   * @returns {Promise<Object[]>} A structured list of detailed bookings.
   */
  static async getAllWithDetails() {
    console.log("📌 Running SQL query for all bookings with details...");

    const sql = `...`; // truncated for clarity, your body remains same

    const rows = await this.query(sql);
    // mapping logic remains unchanged...
    return mapped;
  }

  /**
   * Finds an existing booking by user and session.
   *
   * @async
   * @function findBooking
   * @param {number} userId - The user ID.
   * @param {number} sessionId - The session ID.
   * @returns {Promise<Object|null>} Booking or null if not found.
   */
  static async findBooking(userId, sessionId) {
    const sql = `SELECT * FROM bookings WHERE user_id = ? AND session_id = ? AND deleted = 0`;
    const rows = await this.query(sql, [userId, sessionId]);
    return rows[0] || null;
  }

  /**
   * Retrieves all session times for a user’s bookings.
   *
   * @async
   * @function getUserBookingsTime
   * @param {number} userId - The user ID.
   * @returns {Promise<Object[]>} A list of start and end times.
   */
  static async getUserBookingsTime(userId) {
    const sql = `
      SELECT s.start_time, s.end_time 
      FROM bookings b
      JOIN sessions s ON b.session_id = s.id
      WHERE b.user_id = ? AND b.deleted = 0
    `;
    return await this.query(sql, [userId]);
  }
/**
 * Get all bookings for a specific user, with optional filters for activity, trainer, and date range.
 *
 * @param {number} userId - The ID of the user.
 * @param {Object} [filters={}] - Optional filters: { activity, trainer, start_date, end_date }.
 * @returns {Promise<Array>} Array of bookings with session details.
 */

static async getUserBookings(userId, filters = {}) {
  const { activity, trainer, start_date, end_date } = filters;

  let sql = `
    SELECT 
        b.id AS booking_id,
        b.created_at AS booking_created,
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
    WHERE b.user_id = ?
      AND b.deleted = 0
      AND s.deleted = 0
      AND a.deleted = 0
      AND l.deleted = 0
      AND u.deleted = 0
  `;

  const params = [userId];

  if (activity) { sql += " AND a.id = ?"; params.push(activity); }
  if (trainer) { sql += " AND u.id = ?"; params.push(trainer); }
  // 🔹 CHANGED: Use DATE() to ignore time portion
  if (start_date) { sql += " AND DATE(s.start_time) >= ?"; params.push(start_date); }
  if (end_date) { sql += " AND DATE(s.start_time) <= ?"; params.push(end_date); }

  // 🔹 CHANGED: Only apply default CURDATE() filter if no explicit dates
  //if (!start_date && !end_date) {
    //sql += " AND s.start_time >= CURDATE()";
 // }

  sql += " ORDER BY s.start_time ASC";

  console.log("📌 Executing SQL:\n", sql);
  console.log("📌 SQL parameters:", params);

  const rows = await this.query(sql, params);

  console.log("📥 [BookingModel] Raw DB rows count:", rows.length);
  if (rows.length) console.log("📥 [BookingModel] Sample first row:", rows[0]);

  // 👇 Return rows exactly as fetched (flattened)
  return rows;
}

/**
 * Retrieves start and end times of a session.
 *
 * @async
 * @function getSessionTime
 * @param {number} sessionId - The session ID.
 * @returns {Promise<Object|null>} The session start/end times, or null if not found.
 */
static async getSessionTime(sessionId) {
  const sql = `
    SELECT start_time, end_time
    FROM sessions
    WHERE id = ? AND deleted = 0
    LIMIT 1
  `;
  const rows = await this.query(sql, [sessionId]);
  return rows.length ? rows[0] : null;
}




}