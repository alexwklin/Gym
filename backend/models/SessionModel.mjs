import { DatabaseModel } from "./DatabaseModel.mjs";

/**
 * Represents a gym session.
 * Extends DatabaseModel for DB operations.
 */
export class SessionModel extends DatabaseModel {
  /**
   * Create a new SessionModel instance.
   * @param {number} id - Session ID.
   * @param {number} activityId - Activity ID.
   * @param {number} trainerId - Trainer (user) ID.
   * @param {number} locationId - Location ID.
   * @param {string} startTime - Start time "YYYY-MM-DD HH:mm:ss".
   * @param {string} endTime - End time "YYYY-MM-DD HH:mm:ss".
   * @param {number} maxCapacity - Maximum capacity.
   * @param {number} deleted - Soft delete flag (0 = active, 1 = deleted).
   */
  constructor(
    id,
    activityId,
    trainerId,
    locationId,
    startTime,
    endTime,
    maxCapacity,
    deleted
  ) {
    super();
    this.id = id;
    this.activityId = activityId;
    this.trainerId = trainerId;
    this.locationId = locationId;
    this.startTime = startTime;
    this.endTime = endTime;
    this.maxCapacity = maxCapacity;
    this.deleted = deleted;
  }

  /**
   * Map database row to SessionModel instance.
   * @param {Object} row - Raw database row.
   * @returns {SessionModel} SessionModel instance.
   */
  static tableToModel(row) {
    return new SessionModel(
      Number(row.id),
      Number(row.activity_id),
      Number(row.trainer_id),
      Number(row.location_id),
      row.start_time,
      row.end_time,
      Number(row.max_capacity),
      row.deleted
    );
  }

  /**
   * Get all sessions with optional filters.
   * @async
   * @param {Object} [filters={}] - Filters object.
   * @param {number} [filters.activityId] - Filter by activity ID.
   * @param {number} [filters.locationId] - Filter by location ID.
   * @param {number} [filters.trainerId] - Filter by trainer ID.
   * @param {string} [filters.startDate] - Filter by start date "YYYY-MM-DD".
   * @param {string} [filters.endDate] - Filter by end date "YYYY-MM-DD".
   * @returns {Promise<Array<Object>>} Array of session objects with joined info.
   */
  static async getAll(filters = {}) {
    let sql = `
      SELECT
        s.id,
        s.activity_id,
        s.trainer_id,
        s.location_id,
        s.start_time,
        s.end_time,
        s.max_capacity,
        s.deleted,
        a.name AS activity_name,
        l.center,
        l.room,
        u.first_name,
        u.last_name
      FROM sessions s
      JOIN activities a ON s.activity_id = a.id
      JOIN locations l ON s.location_id = l.id
      JOIN users u ON s.trainer_id = u.id
      WHERE 1=1
    `;

    const params = [];

    if (filters.activityId) {
      sql += ` AND s.activity_id = ?`;
      params.push(filters.activityId);
    }
    if (filters.locationId) {
      sql += ` AND s.location_id = ?`;
      params.push(filters.locationId);
    }
    if (filters.trainerId) {
      sql += ` AND s.trainer_id = ?`;
      params.push(filters.trainerId);
    }
    if (filters.startDate) {
      sql += ` AND DATE(s.start_time) >= ?`;
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      sql += ` AND DATE(s.start_time) <= ?`;
      params.push(filters.endDate);
    }

    sql += ` ORDER BY s.start_time ASC`;

    const rows = await this.query(sql, params);

    function formatDisplay(datetimeStr) {
      if (!datetimeStr) return '';
      const dt = new Date(datetimeStr);
      if (isNaN(dt)) return '';
      return dt.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
    }

    const mappedRows = rows.map(row => ({
      id: Number(row.s.id),
      activityId: Number(row.s.activity_id),
      trainerId: Number(row.s.trainer_id),
      locationId: Number(row.s.location_id),
      startTime: row.s.start_time,
      endTime: row.s.end_time,
      maxCapacity: Number(row.s.max_capacity),
      deleted: row.s.deleted,
      activity_name: row.a.activity_name || row.a.name,
      center: row.l.center,
      room: row.l.room,
      trainer_first_name: row.u.first_name,
      trainer_last_name: row.u.last_name,
      start_display: formatDisplay(row.s.start_time),
      end_display: formatDisplay(row.s.end_time),
      date_value: row.s.start_time ? row.s.start_time.split(' ')[0] : ''
    }));

    console.log('Mapped Session rows:', mappedRows);
    return mappedRows;
  }

  /**
   * Get a session by ID with joined activity, location, and trainer info.
   * @async
   * @param {number} id - Session ID.
   * @returns {Promise<Object>} Session object.
   * @throws {Error} If session not found.
   */
  static async getById(id) {
    const sql = `
      SELECT
        s.id, s.activity_id, s.trainer_id, s.location_id,
        s.start_time, s.end_time, s.max_capacity, s.deleted,
        a.name AS activity_name,
        l.center, l.room,
        u.first_name AS trainer_first_name,
        u.last_name AS trainer_last_name
      FROM sessions s
      LEFT JOIN activities a ON s.activity_id = a.id
      LEFT JOIN locations l ON s.location_id = l.id
      LEFT JOIN users u ON s.trainer_id = u.id
      WHERE s.id = ? AND s.deleted = 0
      LIMIT 1
    `;

    const rows = await this.query(sql, [id]);
    if (!rows || rows.length === 0) return null;

    const row = rows[0];

    return {
      id: Number(row.s.id),
      activityId: Number(row.s.activity_id),
      trainerId: Number(row.s.trainer_id),
      locationId: Number(row.s.location_id),
      startTime: row.s.start_time,
      endTime: row.s.end_time,
      maxCapacity: Number(row.s.max_capacity),
      deleted: Boolean(row.s.deleted),
      activity: { name: row.a?.activity_name || "" },
      location: { center: row.l?.center || "", room: row.l?.room || "" },
      trainer: {
        firstName: row.u?.trainer_first_name || "",
        lastName: row.u?.trainer_last_name || ""
      }
    };
  }

  /**
   * Update the max capacity of a session.
   * @async
   * @param {number} sessionId - Session ID.
   * @param {number} newCapacity - New max capacity.
   * @returns {Promise<boolean>} True if updated.
   */
  static async updateCapacity(sessionId, newCapacity) {
    const sql = "UPDATE sessions SET max_capacity = ? WHERE id = ?";
    const [result] = await this.query(sql, [newCapacity, sessionId]);
    return result.affectedRows > 0;
  }

  /**
   * Insert a new session.
   * @param {SessionModel} session - Session object.
   * @returns {Promise<import('mysql2').OkPacket>} Result of insert query.
   */
  static create(session) {
    return this.query(
      `INSERT INTO sessions 
       (activity_id, trainer_id, location_id, start_time, end_time, max_capacity, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        session.activityId,
        session.trainerId,
        session.locationId,
        session.startTime,
        session.endTime,
        session.maxCapacity,
        session.deleted,
      ]
    );
  }

  /**
   * Update an existing session.
   * @param {SessionModel} session - Session object.
   * @returns {Promise<import('mysql2').OkPacket>} Result of update query.
   */
  static update(session) {
    return this.query(
      `UPDATE sessions SET 
       activity_id = ?, trainer_id = ?, location_id = ?, start_time = ?, end_time = ?, max_capacity = ?, deleted = ?
       WHERE id = ?`,
      [
        session.activityId,
        session.trainerId,
        session.locationId,
        session.startTime,
        session.endTime,
        session.maxCapacity,
        session.deleted,
        session.id,
      ]
    );
  }

  /**
   * Soft delete a session by setting deleted = 1.
   * @async
   * @param {number} id - Session ID.
   * @returns {Promise<import('mysql2').OkPacket>} Result of update query.
   */
  static async delete(id) {
    const sql = "UPDATE sessions SET deleted = 1 WHERE id = ?";
    return this.query(sql, [id]);
  }

  /**
   * Restore a soft-deleted session by setting deleted = 0.
   * @async
   * @param {number} id - Session ID.
   * @returns {Promise<import('mysql2').OkPacket>} Result of update query.
   */
  static async restore(id) {
    const sql = "UPDATE sessions SET deleted = 0 WHERE id = ?";
    return this.query(sql, [id]);
  }
}
