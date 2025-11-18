import express from "express";
import { body, validationResult } from "express-validator";
import sanitizeHtml from "sanitize-html";
import { PostModel } from "../../models/PostModel.mjs";
import { APIAuthenticationController } from "./APIAuthenticationController.mjs";

export class APIPostController {
    static routes = express.Router();

    static {
        // Get all posts (public)
        this.routes.get("/", this.getAllPosts);

        // Get posts of authenticated user
        this.routes.get(
            "/self",
            APIAuthenticationController.restrict("any"),
            this.getMyPosts
        );

        // Create post
        this.routes.post(
            "/",
            APIAuthenticationController.restrict(["admin", "member", "trainer"]),
            this.validatePost(),
            this.createPost
        );

        // Update post
        this.routes.put(
            "/:id",
            APIAuthenticationController.restrict(["admin", "member", "trainer"]),
            this.validatePost(),
            this.updatePost
        );

        // Delete post
        this.routes.delete(
            "/:id",
            APIAuthenticationController.restrict(["admin", "member", "trainer"]),
            this.deletePost
        );
    }

    static validatePost() {
        return [
            body("subject")
                .trim()
                .isLength({ min: 3, max: 100 })
                .withMessage("Subject must be 3-100 characters")
                .custom((v) => sanitizeHtml(v, { allowedTags: [], allowedAttributes: {} }) === v),
            body("content")
                .trim()
                .isLength({ min: 5, max: 2000 })
                .withMessage("Content must be 5-2000 characters")
                .custom((v) => sanitizeHtml(v, {
                    allowedTags: ["b","i","em","strong","u","p","ul","ol","li","br"],
                    allowedAttributes: {}
                }) === v)
        ];
    }

    /**
     * @openapi
     * /api/posts:
     *   get:
     *     summary: Get all posts
     *     tags: [Posts]
     *     responses:
     *       '200':
     *         description: List of all posts
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: "#/components/schemas/Post"
     *       default:
     *         $ref: "#/components/responses/Error"
     */
    static async getAllPosts(req, res) {
        try {
            const posts = await PostModel.getAll();
            // Ensure each post includes `deleted` property for OpenAPI validation
            const response = posts.map(p => ({
                id: p.id,
                userId: p.userId,
                subject: p.subject,
                content: p.content,
                created: new Date(p.createdAt).toISOString(),
                deleted: false,
                author: {
                    firstName: p.author.firstName,
                    lastName: p.author.lastName
                }
            }));
            res.status(200).json(response);
        } catch (err) {
            res.status(500).json({ message: "Error fetching posts", errors: [err.message] });
        }
    }

    /**
     * @openapi
     * /api/posts/self:
     *   get:
     *     summary: Get posts of the authenticated user
     *     tags: [Posts]
     *     security:
     *       - ApiKey: []
     *     responses:
     *       '200':
     *         description: Posts belonging to the user
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: "#/components/schemas/Post"
     *       default:
     *         $ref: "#/components/responses/Error"
     */
    static async getMyPosts(req, res) {
        try {
            const userId = req.authenticatedUser.id;
            const posts = await PostModel.getByUserId(userId);
            const response = posts.map(p => ({
                id: p.id,
                userId: p.userId,
                subject: p.subject,
                content: p.content,
                created: new Date(p.createdAt).toISOString(),
                deleted: false,
                author: {
                    firstName: p.author.firstName,
                    lastName: p.author.lastName
                }
            }));
            res.status(200).json(response);
        } catch (err) {
            res.status(500).json({ message: "Error fetching your posts", errors: [err.message] });
        }
    }

    /**
     * @openapi
     * /api/posts:
     *   post:
     *     summary: Create a new post
     *     tags: [Posts]
     *     security:
     *       - ApiKey: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [subject, content]
     *             properties:
     *               subject:
     *                 type: string
     *                 example: "My First Post"
     *               content:
     *                 type: string
     *                 example: "This is the content of the post."
     *     responses:
     *       '201':
     *         $ref: "#/components/responses/Created"
     *       '400':
     *         $ref: "#/components/responses/Error"
     */
    static async createPost(req, res) {

        console.log("[createPost] received body:", req.body);
        console.log("[createPost] authenticatedUser:", req.authenticatedUser);

        const errors = validationResult(req);
        console.log("[createPost] validation errors:", errors.array());
        if (!errors.isEmpty()) {
            return res.status(400).json({ message: "Validation Error", errors: errors.array().map(e => e.msg) });
        }

        try {
            const { subject, content } = req.body;
            const result = await PostModel.create({
                userId: req.authenticatedUser.id,
                subject,
                content
            });

            // Respond using insertId to match OpenAPI schema
            res.status(201).json({
                id: result.insertId,
                message: "New item created"
            });
        } catch (err) {
            console.error("[createPost] error:", err);
            res.status(500).json({ message: "Error creating post", errors: [err.message] });
        }
    }

    /**
     * @openapi
     * /api/posts/{id}:
     *   put:
     *     summary: Update a post
     *     tags: [Posts]
     *     security:
     *       - ApiKey: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema:
     *           type: integer
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [subject, content]
     *             properties:
     *               subject:
     *                 type: string
     *               content:
     *                 type: string
     *     responses:
     *       '200':
     *         $ref: "#/components/responses/Updated"
     *       '400':
     *         $ref: "#/components/responses/Error"
     *       '403':
     *         description: Forbidden
     */
    static async updatePost(req, res) {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ message: "Validation Error", errors: errors.array().map(e => e.msg) });
        }

        const postId = parseInt(req.params.id);
        const { subject, content } = req.body;
        const user = req.authenticatedUser;

        try {
            if (user.role === "admin") {
                await PostModel.update({ id: postId, subject, content });
            } else {
                const result = await PostModel.updateByUser({ id: postId, userId: user.id, subject, content });
                if (result.affectedRows === 0) {
                    return res.status(403).json({ message: "Forbidden: Cannot update this post" });
                }
            }
            res.status(200).json({ message: "Post updated" });
        } catch (err) {
            res.status(500).json({ message: "Error updating post", errors: [err.message] });
        }
    }

    /**
     * @openapi
     * /api/posts/{id}:
     *   delete:
     *     summary: Delete a post
     *     tags: [Posts]
     *     security:
     *       - ApiKey: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema:
     *           type: integer
     *     responses:
     *       '200':
     *         $ref: "#/components/responses/Deleted"
     *       '403':
     *         description: Forbidden
     *       '500':
     *         $ref: "#/components/responses/Error"
     */
    static async deletePost(req, res) {
        const postId = parseInt(req.params.id);
        const user = req.authenticatedUser;

        try {
            if (user.role === "admin") {
                await PostModel.delete(postId);
            } else {
                const posts = await PostModel.getByUserId(user.id);
                if (!posts.some(p => p.id === postId)) {
                    return res.status(403).json({ message: "Forbidden: Cannot delete this post" });
                }
                await PostModel.delete(postId);
            }
            res.status(200).json({ message: "Item deleted" });
        } catch (err) {
            res.status(500).json({ message: "Error deleting post", errors: [err.message] });
        }
    }
}
