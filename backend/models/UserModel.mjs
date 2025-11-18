import { DatabaseModel } from "./DatabaseModel.mjs"
import mysql from "mysql2/promise"

export const USER_ROLE_ADMIN = "admin"
export const USER_ROLE_TRAINER = "trainer"
export const USER_ROLE_MEMBER = "member"

export class UserModel extends DatabaseModel {
    /**
     * Create a UserModel instance.
     * @param {number|null} id - User ID (null if new user).
     * @param {string} firstName - User's first name.
     * @param {string} lastName - User's last name.
     * @param {string} email - User's email address.
     * @param {string} password - User's hashed password.
     * @param {string} role - User's role (admin, trainer, member).
     * @param {string|null} authenticationKey - User's authentication key.
     */
    constructor(id, firstName, lastName, email, password, role, authenticationKey = null) {
        super()
        this.id = id
        this.firstName = firstName
        this.lastName = lastName
        this.email = email
        this.password = password
        this.role = role
        this.authenticationKey = authenticationKey
    }

    /**
     * Convert a database row to a UserModel instance.
     */
    static tableToModel(row) {
        if (row.users) row = row.users
        return new UserModel(
            row["id"],
            row["first_name"],
            row["last_name"],
            row["email"],
            row["password"],
            row["role"],
            row["authentication_key"]
        )
    }

    static getAll() {
        return this.query("SELECT * FROM users WHERE deleted = 0")
            .then(result => result.map(row => this.tableToModel(row)))
    }

    static getById(id) {
        return this.query("SELECT * FROM users WHERE id = ? AND deleted = 0", [id])
            .then(result =>
                result.length > 0
                    ? this.tableToModel(result[0])
                    : Promise.reject("User not found")
            )
    }

    static async getByEmail(email) {
        const result = await this.query("SELECT * FROM users WHERE email = ? AND deleted = 0", [email])
        if (result.length === 0) throw "User not found"
        return this.tableToModel(result[0])
    }

    static getByAuthenticationKey(authenticationKey) {
        return this.query("SELECT * FROM users WHERE authentication_key = ? AND deleted = 0", [authenticationKey])
            .then(result =>
                result.length > 0
                    ? this.tableToModel(result[0])
                    : Promise.reject("User not found")
            )
    }

    static update(user) {
        let sql, params

        if (user.password && user.password.trim() !== "") {
            sql = `
                UPDATE users
                SET first_name = ?, last_name = ?, email = ?, password = ?, role = ?, authentication_key = ?
                WHERE id = ? AND deleted = 0
            `
            params = [user.firstName, user.lastName, user.email, user.password, user.role, user.authenticationKey, user.id]
        } else {
            sql = `
                UPDATE users
                SET first_name = ?, last_name = ?, email = ?, role = ?, authentication_key = ?
                WHERE id = ? AND deleted = 0
            `
            params = [user.firstName, user.lastName, user.email, user.role, user.authenticationKey, user.id]
        }

        return this.query(sql, params)
    }

    static create(user) {
        return this.query(`
            INSERT INTO users 
            (first_name, last_name, email, password, role, authentication_key)
            VALUES (?, ?, ?, ?, ?, ?)
        `,
            [user.firstName, user.lastName, user.email, user.password, user.role, user.authenticationKey || null]
        )
    }

    static delete(id) {
        return this.query(
            `UPDATE users SET deleted = 1 WHERE id = ?`,
            [id]
        )
    }

    static async getAllTrainers() {
    const sql = `SELECT * FROM users WHERE role = ? AND deleted = 0 ORDER BY first_name ASC`
    const rows = await this.query(sql, ["trainer"])
    return rows.map(r => this.tableToModel(r))
}

}
