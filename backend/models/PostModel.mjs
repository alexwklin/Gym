import { DatabaseModel } from "./DatabaseModel.mjs"
import mysql from "mysql2/promise"

export class PostModel extends DatabaseModel {

    /**
     * Create a PostModel instance.
     * @param {number|null} id - Unique identifier of the post.
     * @param {number} userId - ID of the post's owner.
     * @param {string} subject - Post title or subject.
     * @param {string} content - Post content.
     * @param {Date|string} createdAt - Date of post creation.
     * @param {{firstName: string, lastName: string}} author - Post author's info.
     */
    constructor(id, userId, subject, content, createdAt, author) {
        super()
        this.id = id
        this.userId = userId
        this.subject = subject
        this.content = content
        this.createdAt = createdAt
        this.author = author // { firstName, lastName }
    }

   /**
     * Convert a database row to a PostModel instance.
     * @param {Object} row - Database row with post and author info.
     * @returns {PostModel} PostModel instance representing the row.
     */
    
    static tableToModel(row) {
    return new PostModel(
        row.p.id,
        row.p.user_id,
        row.p.subject,
        row.p.content,
        row.p.created_at,
        {
            firstName: row.u?.first_name || "Unknown",
            lastName: row.u?.last_name || ""
        }
    )
}

 /**
     * Retrieve all posts with author info.
     * @async
     * @returns {Promise<Array<PostModel>>} Resolves to an array of PostModel instances.
     * @throws {Error} If the database query fails.
     */
    static async getAll() {
        try {
            const result = await this.query(`
                SELECT p.id, p.user_id, p.subject, p.content, p.created_at,
                       u.first_name, u.last_name
                FROM posts p
                LEFT JOIN users u ON p.user_id = u.id
                WHERE p.deleted = 0
                ORDER BY p.created_at DESC
            `)
            console.log("Raw DB rows:", result)  

            return result.map(row => this.tableToModel(row))
        } catch (err) {
            console.error("PostModel.getAll error:", err)
            throw err
        }
    }

    /**
     * Retrieve all posts for a specific user.
     * @async
     * @param {number} userId - ID of the user whose posts to fetch.
     * @returns {Promise<Array<PostModel>>} Resolves to an array of PostModel instances.
     * @throws {Error} If the database query fails.
     */
    static async getByUserId(userId) {
        try {
            const result = await this.query(`
                SELECT p.id, p.user_id, p.subject, p.content, p.created_at,
                       u.first_name, u.last_name
                FROM posts p
                LEFT JOIN users u ON p.user_id = u.id
                WHERE p.user_id = ? AND p.deleted = 0
                ORDER BY p.created_at DESC
            `, [userId])
            return result.map(row => this.tableToModel(row))
        } catch (err) {
            console.error("PostModel.getByUserId error:", err)
            throw err
        }
    }

    /**
     * Create a new post.
     * @param {PostModel} post - PostModel instance to insert.
     * @returns {Promise<mysql.OkPacket>} Resolves to MySQL OkPacket for the insert.
     */
    static create(post) {
        return this.query(`
            INSERT INTO posts (user_id, subject, content)
            VALUES (?, ?, ?)
        `, [post.userId, post.subject, post.content])
    }

    /**
     * Admin update (for moderation or bulk edits)
     * @param {PostModel} post 
     * @returns {Promise<mysql.OkPacket>}
     */
    static update(post) {
        return this.query(`
            UPDATE posts
            SET subject = ?, content = ?
            WHERE id = ? AND deleted = 0
        `, [post.subject, post.content, post.id])
    }

    /**
     * User-specific update of a post (only if user owns the post).
     * @param {PostModel} post - PostModel instance with updated data.
     * @returns {Promise<mysql.OkPacket>} Resolves to MySQL OkPacket for the update.
     */
    static updateByUser(post) {
        return this.query(`
            UPDATE posts
            SET subject = ?, content = ?
            WHERE id = ? AND user_id = ? AND deleted = 0
        `, [post.subject, post.content, post.id, post.userId])
    }

     /**
     * Soft delete a post.
     * @param {number} postId - ID of the post to soft delete.
     * @returns {Promise<mysql.OkPacket>} Resolves to MySQL OkPacket for the delete.
     */
    static delete(postId) {
        return this.query(`
            UPDATE posts
            SET deleted = 1
            WHERE id = ?
        `, [postId])
    }
}
