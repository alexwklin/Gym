import { DatabaseModel } from "./DatabaseModel.mjs";
import mysql from "mysql2/promise";

/**
 * Represents a trainer in the system.
 */
export class TrainerModel {
  /**
   * Create a TrainerModel instance.
   * @param {number} id - Trainer ID.
   * @param {string} firstName - Trainer first name.
   * @param {string} lastName - Trainer last name.
   * @param {string} email - Trainer email.
   * @param {string} role - User role (should be 'trainer').
   * @param {number} deleted - Soft delete flag (0 or 1).
   */
  constructor(id, firstName, lastName, email, role, deleted) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.email = email;
    this.role = role;
    this.deleted = deleted;
  }

  /**
   * Get all active trainers.
   * @async
   * @returns {Promise<TrainerModel[]>} Array of TrainerModel instances.
   */
  static async getAll() {
    const sql = `
      SELECT id, first_name, last_name, email, role, deleted
      FROM users
      WHERE role = 'trainer'
        AND deleted = 0
      ORDER BY last_name, first_name
    `;
    const rows = await DatabaseModel.query(sql);

    // console.log("Raw trainer rows:", rows);   

    return rows.map(row => {
      const tr = row.users ?? row;  // unwrap if nested
      return new TrainerModel(
        tr.id,
        tr.first_name,
        tr.last_name,
        tr.email,
        tr.role,
        tr.deleted
      );
    });
  }
}
