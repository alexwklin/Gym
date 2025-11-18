import { DatabaseModel } from "./DatabaseModel.mjs";
import { UserModel } from "./UserModel.mjs";
import { SessionModel } from "./SessionModel.mjs";

/**
 * Represents the association between a session and a user.
 * Extends DatabaseModel for database operations.
 */
export class SessionUserModel extends DatabaseModel {

    /**
     * Create a SessionUserModel instance.
     * @param {SessionModel} session - Session object.
     * @param {UserModel} user - User object.
     */
    constructor(session, user) {
        super();
        this.session = session;
        this.user = user;
    }

    /**
     * Convert a database row to SessionUserModel instance.
     * @param {Object} row - Raw database row containing sessions and users.
     * @returns {SessionUserModel} SessionUserModel instance.
     */
    static tableToModel(row) {
        return new SessionUserModel(
            SessionModel.tableToModel(row.sessions),
            UserModel.tableToModel(row.users)
        );
    }

    /**
     * Get all session-user associations.
     * @async
     * @returns {Promise<Array<SessionUserModel>>} Array of SessionUserModel instances.
     */
    static getAll() {
        return this.query(`
            SELECT * FROM sessions INNER JOIN sessions 
            ON sessions.updated_by_user_id = user.id
            WHERE sessions.deleted = 0
        `, [])
        .then(result => result.map(row => this.tableToModel(row)));
    }
}
