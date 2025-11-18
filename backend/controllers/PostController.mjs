import express from "express"
import { body, validationResult } from "express-validator"
import sanitizeHtml from "sanitize-html"
import { PostModel } from "../models/PostModel.mjs"
import { USER_ROLE_ADMIN } from "../models/UserModel.mjs"
import { AuthenticationController } from "./AuthenticationController.mjs"

/**
 * Controller for managing blog posts.
 * 
 * This controller handles both public and authenticated views:
 * - Viewing all posts (public).
 * - Viewing, creating, updating, and deleting posts (for logged-in users).
 * 
 * Admins can manage all posts, while members and trainers can only manage their own.
 */
export class PostController {
    /** 
     * Express router instance for defining post-related routes.
     * @type {import('express').Router} 
     */
    static routes = express.Router()

    static {
        // Public view: all posts
        this.routes.get("/", this.viewPosts)

        // Management view (authors & admins)
        this.routes.get(
            "/manage",
            AuthenticationController.restrict(["admin", "member", "trainer"]),
            this.viewPostManagement
        )

        // Create post
        this.routes.post(
            "/create",
            AuthenticationController.restrict(["admin", "member", "trainer"]),
            this.validatePost(),
            this.createPost
        )

        // Update post
        this.routes.post(
            "/update/:id",
            AuthenticationController.restrict(["admin", "member", "trainer"]),
            this.validatePost(),
            this.updatePost
        )

        // Delete post
        this.routes.post(
            "/delete/:id",
            AuthenticationController.restrict(["admin", "member", "trainer"]),
            this.deletePost
        )
    }

    // === Validation + Sanitization rules ===
    /**
     * Returns an array of validation and sanitization rules
     * for creating or updating a blog post.
     * 
     * - Validates that `subject` is between 3 and 100 characters.
     * - Validates that `content` is between 5 and 2000 characters.
     * - Sanitizes input to prevent XSS attacks.
     *
     * @returns {import('express-validator').ValidationChain[]} Array of validation rules
     */
   static validatePost() {
    return [
        body("subject")
            .trim()
            .isLength({ min: 3, max: 100 }).withMessage("Subject must be between 3 and 100 characters")
            .custom((value) => {
                const sanitized = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
                if (sanitized !== value) {
                    // XSS content detected → stop the request
                    throw new Error("Subject contains forbidden script tags. Post blocked.");
                }
                return true;
            }),

        body("content")
            .trim()
            .isLength({ min: 5, max: 2000 }).withMessage("Content must be between 5 and 2000 characters")
            .custom((value) => {
                const sanitized = sanitizeHtml(value, {
                    allowedTags: ["b","i","em","strong","u","p","ul","ol","li","br"],
                    allowedAttributes: {}
                });
                if (sanitized !== value) {
                    // XSS content detected → stop the request
                    throw new Error("Content contains forbidden script tags. Post blocked.");
                }
                return true;
            })
    ];
}

   

     /**
     * Render the public posts page with all posts.
     * 
     * @async
     * @param {import('express').Request} req - The HTTP request object
     * @param {import('express').Response} res - The HTTP response object
     * @returns {Promise<void>}
     */
    static async viewPosts(req, res) {
        try {
            // Directly fetch posts with author info using join in PostModel
            const posts = await PostModel.getAll()

            res.render("post", {
                posts,
                user: req.session.user || null
            })
        } catch (err) {
            console.error("Error loading posts:", err)
            res.status(500).render("status", {
                status: "Server Error",
                message: "Unable to load posts.",
                user: req.session.user, showBack: true
            })
        }
    }

   
     /**
     * Render the post management dashboard for authors or admins.
     * 
     * - Admins see **all posts**.
     * - Members/Trainers see **only their own posts**.
     *
     * @async
     * @param {import('express').Request} req - The HTTP request object
     * @param {import('express').Response} res - The HTTP response object
     * @returns {Promise<void>}
     */
    static async viewPostManagement(req, res) {
        try {
            const currentUser = req.session.user
            const isAdmin = currentUser.role === USER_ROLE_ADMIN

            const posts = isAdmin
                ? await PostModel.getAll()
                : await PostModel.getByUserId(currentUser.id)

            res.render("post_management", {
                posts,
                user: currentUser
            })
        } catch (err) {
            console.error("Error loading post management:", err)
            res.status(500).send("Error loading post management")
        }
    }


    /**
     * Create a new blog post by the currently logged-in user.
     * 
     * @async
     * @param {import('express').Request} req - The HTTP request object
     * @param {import('express').Response} res - The HTTP response object
     * @returns {Promise<void>}
     */
    static async createPost(req, res) {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.status(400).render("status", {
                status: "Validation Error",
                message: errors.array().map(e => e.msg).join(", "),
                user: req.session.user,
                showBack: true
            })
        }

        const { subject, content } = req.body
        const currentUser = req.session.user

        try {
            await PostModel.create({
                userId: currentUser.id,
                subject,
                content
            })
            res.redirect("/posts/manage")
        } catch (err) {
            console.error("Error creating post:", err)
            res.status(500).send("Error creating post")
        }
    }

     /**
     * Update an existing blog post.
     * 
     * - Admins can update **any post**.
     * - Members/Trainers can only update **their own posts**.
     *
     * @async
     * @param {import('express').Request} req - The HTTP request object
     * @param {import('express').Response} res - The HTTP response object
     * @returns {Promise<void>}
     */
    static async updatePost(req, res) {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.status(400).render("status", {
                status: "Validation Error",
                message: errors.array().map(e => e.msg).join(", "),
                user: req.session.user,
                showBack: true
            })
        }

        const postId = parseInt(req.params.id)
        const { subject, content } = req.body
        const currentUser = req.session.user

        try {
            if (currentUser.role === USER_ROLE_ADMIN) {
                await PostModel.update({ id: postId, subject, content })
            } else {
                await PostModel.updateByUser({ id: postId, userId: currentUser.id, subject, content })
            }
            res.redirect("/posts/manage")
        } catch (err) {
            console.error("Error updating post:", err)
            res.status(500).send("Error updating post")
        }
    }

    /**
     * Delete a blog post.
     * 
     * - Admins can delete **any post**.
     * - Members/Trainers can only delete **their own posts**.
     *
     * @async
     * @param {import('express').Request} req - The HTTP request object
     * @param {import('express').Response} res - The HTTP response object
     * @returns {Promise<void>}
     */
    static async deletePost(req, res) {
        const postId = parseInt(req.params.id)
        const currentUser = req.session.user

        try {
            const posts = await PostModel.getByUserId(currentUser.id)
            const ownsPost = posts.some(p => p.id === postId)

            if (currentUser.role === USER_ROLE_ADMIN || ownsPost) {
                await PostModel.delete(postId)
                res.redirect("/posts/manage")
            } else {
                res.status(403).send("Forbidden: Cannot delete this post")
            }
        } catch (err) {
            console.error("Error deleting post:", err)
            res.status(500).send("Error deleting post")
        }
    }
}
