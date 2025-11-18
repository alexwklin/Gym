import mysql from "mysql2/promise";

/**
 * DatabaseModel provides a reusable wrapper for interacting with the MySQL database.
 * It uses a connection pool to manage queries efficiently.
 */
export class DatabaseModel {
    /**
     * Shared MySQL connection pool.
     * @type {mysql.Pool}
     */
    static connection;

    // Initialize the connection pool when the class is first loaded
    static {
        this.connection = mysql.createPool({
            host: "localhost",
            user: "gym_manager",
            password: "Abcd1234abcd!",
            database: "high-st-api",
            nestTables: true,
            dateStrings: true,
        });
    }

    /**
     * Executes a SQL query against the database.
     *
     * @async
     * @param {string} sql - The SQL query string with placeholders (e.g., `SELECT * FROM users WHERE id = ?`).
     * @param {any | Array<any>} [values] - The parameter values to safely substitute into the query.
     * @returns {Promise<mysql.OkPacket | mysql.RowDataPacket[] | mysql.RowDataPacket[][]>} 
     * - A promise that resolves with the query result. 
     *   - `OkPacket` for insert/update/delete statements.
     *   - `RowDataPacket[]` for select queries.
     * @throws {Error} If the database query fails.
     */
    static query(sql, values) {
        return this.connection.query(sql, values).then(([result]) => result);
    }

    /**
     * Converts a JavaScript Date object into a MySQL-compatible date string (`YYYY-MM-DD`).
     *
     * @param {Date} date - The JavaScript Date object to convert.
     * @returns {string} - The formatted date string in `YYYY-MM-DD` format.
     */
    static toMySqlDate(date) {
        const year = date.toLocaleString("default", { year: "numeric" });
        const month = date.toLocaleString("default", { month: "2-digit" });
        const day = date.toLocaleString("default", { day: "2-digit" });

        return [year, month, day].join("-");
    }
}
