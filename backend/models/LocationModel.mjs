import { DatabaseModel } from "./DatabaseModel.mjs";

/**
 * Represents a location within the system.
 * Provides methods to interact with the `locations` table and handle cascading deletes.
 */
export class LocationModel {
  /**
   * Construct a LocationModel instance.
   * @param {number} id - Unique identifier of the location.
   * @param {string} center - The name of the center where the location belongs.
   * @param {string} room - The specific room within the center.
   * @param {number} deleted - Flag indicating if the location is soft-deleted (0 = active, 1 = deleted).
   */
  constructor(id, center, room, deleted) {
    this.id = id;
    this.center = center;
    this.room = room;
    this.deleted = deleted;
  }

  /**
   * Retrieve all active locations (not soft-deleted).
   * @async
   * @returns {Promise<LocationModel[]>} A list of active LocationModel instances.
   * @throws {Error} If database query fails.
   */
  static async getAll() {
    try {
      const sql = `
        SELECT id, center, room, deleted
        FROM locations
        WHERE deleted = 0
        ORDER BY center ASC, room ASC
      `;

      const rows = await DatabaseModel.query(sql);

      return rows.map(row => {
        const loc = row.locations || row; // mysql2 may return nested objects
        return new LocationModel(loc.id, loc.center, loc.room, loc.deleted);
      });
    } catch (error) {
      console.error("[LocationModel] getAll() failed:", error);
      throw error;
    }
  }

  /**
   * Create a new location record in the database.
   * @async
   * @param {string} center - The name of the center.
   * @param {string} room - The room name.
   * @returns {Promise<LocationModel>} The newly created LocationModel instance.
   * @throws {Error} If database insert fails.
   */
  static async create(center, room) {
    try {
      const sql = `
        INSERT INTO locations (center, room, deleted)
        VALUES (?, ?, 0)
      `;
      const result = await DatabaseModel.query(sql, [center, room]);

      return new LocationModel(result.insertId, center, room, 0);
    } catch (error) {
      console.error("[LocationModel] create() failed:", error);
      throw error;
    }
  }

  /**
   * Update an existing location record.
   * @async
   * @param {number} id - The ID of the location to update.
   * @param {string} center - The updated center name.
   * @param {string} room - The updated room name.
   * @returns {Promise<boolean>} True if the update was successful, otherwise false.
   * @throws {Error} If database update fails.
   */
  static async update(id, center, room) {
    try {
      const sql = `
        UPDATE locations
        SET center = ?, room = ?
        WHERE id = ? AND deleted = 0
      `;
      const result = await DatabaseModel.query(sql, [center, room, id]);
      return result.affectedRows > 0;
    } catch (error) {
      console.error("[LocationModel] update() failed:", error);
      throw error;
    }
  }

  /**
   * Soft delete a location and cascade delete related sessions and bookings.
   * - Bookings linked to sessions in this location are soft-deleted.
   * - Sessions linked to this location are soft-deleted.
   * - The location itself is soft-deleted.
   *
   * @async
   * @param {number} id - The ID of the location to delete.
   * @returns {Promise<boolean>} True if the deletion was successful.
   * @throws {Error} If any part of the cascading deletion fails.
   */
  static async delete(id) {
    try {
      await DatabaseModel.query("START TRANSACTION");

      // 1. Soft delete bookings tied to sessions in this location
      await DatabaseModel.query(
        `UPDATE bookings 
         SET deleted = 1
         WHERE session_id IN (
           SELECT id FROM sessions WHERE location_id = ? AND deleted = 0
         )`,
        [id]
      );

      // 2. Soft delete sessions tied to this location
      await DatabaseModel.query(
        "UPDATE sessions SET deleted = 1 WHERE location_id = ? AND deleted = 0",
        [id]
      );

      // 3. Finally soft delete the location itself
      await DatabaseModel.query(
        "UPDATE locations SET deleted = 1 WHERE id = ? AND deleted = 0",
        [id]
      );

      await DatabaseModel.query("COMMIT");
      return true;
    } catch (err) {
      await DatabaseModel.query("ROLLBACK");
      throw new Error("Error soft-deleting location cascade: " + err.message);
    }
  }
}
