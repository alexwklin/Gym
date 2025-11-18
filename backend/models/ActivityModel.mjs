import { DatabaseModel } from "./DatabaseModel.mjs";

/**
 * Represents an activity in the system.
 * 
 * This model provides methods for retrieving, creating, updating,
 * and soft-deleting activities, including cascading deletions to
 * related sessions and bookings.
 */
export class ActivityModel {
    /**
     * Create an ActivityModel instance.
     * @param {number} id - Unique identifier of the activity.
     * @param {string} name - Name of the activity.
     * @param {string} description - Description of the activity.
     * @param {boolean} deleted - Indicates if the activity is soft deleted.
     */
    constructor(id, name, description, deleted) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.deleted = deleted;
    }

    /**
     * Retrieves all activities.
     *
     * @async
     * @function getAll
     * @param {boolean} [includeDeleted=false] - If true, include soft-deleted activities.
     * @returns {Promise<ActivityModel[]>} A promise that resolves to an array of ActivityModel instances.
     * @throws {Error} If the database query fails.
     */
    static async getAll(includeDeleted = false) {
        let sql = `SELECT id, name, description, deleted FROM activities`;
        if (!includeDeleted) sql += ` WHERE deleted = 0`;
        sql += ` ORDER BY name ASC`;

        const rows = await DatabaseModel.query(sql);

        return rows.map(r => {
            const row = r.activities ?? r; // unwrap if nested
            return new ActivityModel(
                row.id,
                row.name,
                row.description,
                row.deleted
            );
        });
    }

    /**
     * Retrieves a single activity by its ID.
     *
     * @async
     * @function getById
     * @param {number} id - The unique identifier of the activity.
     * @returns {Promise<ActivityModel|null>} A promise that resolves to the ActivityModel instance, or null if not found.
     * @throws {Error} If the database query fails.
     */
    static async getById(id) {
        const sql = `SELECT id, name, description, deleted FROM activities WHERE id = ?`;
        const rows = await DatabaseModel.query(sql, [id]);

        if (rows.length === 0) return null;

        const row = rows[0];
        return new ActivityModel(row.id, row.name, row.description, row.deleted);
    }

    /**
     * Creates a new activity.
     *
     * @async
     * @function create
     * @param {string} name - The name of the new activity.
     * @param {string} description - The description of the new activity.
     * @returns {Promise<void>} A promise that resolves when the activity is created.
     * @throws {Error} If the database insert fails.
     */
    static async create(name, description) {
        const sql = `INSERT INTO activities (name, description, deleted) VALUES (?, ?, 0)`;
        await DatabaseModel.query(sql, [name, description]);
    }

    /**
     * Updates an existing activity.
     *
     * @async
     * @function update
     * @param {number} id - The unique identifier of the activity.
     * @param {string} name - The new name of the activity.
     * @param {string} description - The new description of the activity.
     * @returns {Promise<void>} A promise that resolves when the activity is updated.
     * @throws {Error} If the database update fails.
     */
    static async update(id, name, description) {
        const sql = `UPDATE activities SET name = ?, description = ? WHERE id = ?`;
        await DatabaseModel.query(sql, [name, description, id]);
    }

    /**
     * Soft deletes an activity and cascades the deletion to its related sessions and bookings.
     *
     * @async
     * @function delete
     * @param {number} id - The unique identifier of the activity to delete.
     * @returns {Promise<boolean>} A promise that resolves to true if the deletion succeeded.
     * @throws {Error} If the transaction fails or the query encounters an error.
     */
    static async delete(id) {
        try {
            await DatabaseModel.query("START TRANSACTION");

            // 1. Soft delete bookings for sessions with this activity
            await DatabaseModel.query(
                `UPDATE bookings
                 SET deleted = 1
                 WHERE session_id IN (
                   SELECT id FROM sessions WHERE activity_id = ? AND deleted = 0
                 )`,
                [id]
            );

            // 2. Soft delete sessions with this activity
            await DatabaseModel.query(
                "UPDATE sessions SET deleted = 1 WHERE activity_id = ? AND deleted = 0",
                [id]
            );

            // 3. Soft delete the activity itself
            await DatabaseModel.query(
                "UPDATE activities SET deleted = 1 WHERE id = ? AND deleted = 0",
                [id]
            );

            await DatabaseModel.query("COMMIT");
            console.log(`Soft deleted activity ${id} and cascaded to sessions and bookings.`);
            return true;
        } catch (err) {
            await DatabaseModel.query("ROLLBACK");
            throw new Error("Error soft-deleting activity cascade: " + err.message);
        }
    }
}
