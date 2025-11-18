import express from "express";
import bcrypt from "bcryptjs";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { UserModel } from "../models/UserModel.mjs";

/**
 * Controller for managing users within the Admin panel.
 * 
 * This controller handles:
 * - Listing all users
 * - Selecting a specific user for editing
 * - Creating new users
 * - Updating existing users
 * - Deleting users
 * 
 * Accessible only by users with the `admin` role.
 */
export class AdminUserController {
    /** @type {express.Router} Router instance for admin user routes*/
    static routes = express.Router();

    static {
        /**
         * GET route: `/users`
         * 
         * Renders the admin user management page with a list of all users.
         * 
         * @name GET /users
         * @function
         * @memberof AdminUserController
         * @param {express.Request} req - Express request object
         * @param {express.Response} res - Express response object
         */
        this.routes.get("/", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminUserController.#renderAdminUser(req, res);
        });

        /**
         * GET route: `/users/:id`
         * 
         * Renders the admin user management page with a specific user selected for editing.
         * 
         * @name GET /users/:id
         * @function
         * @memberof AdminUserController
         * @param {express.Request} req - Express request object
         * @param {express.Response} res - Express response object
         */
        
        this.routes.get("/:id", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminUserController.#renderAdminUser(req, res);
        });

        /**
         * POST route: `/users`
         * 
         * Handles form submissions for creating, updating, or deleting users.
         * 
         * @name POST /users
         * @function
         * @memberof AdminUserController
         * @param {express.Request} req - Express request object
         * @param {express.Response} res - Express response object
         */
        this.routes.post("/", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminUserController.#handleUserManagement(req, res);
        });

        /**
         * POST route: `/users/:id`
         * 
         * Handles form submissions for updating or deleting a specific user.
         * 
         * @name POST /users/:id
         * @function
         * @memberof AdminUserController
         * @param {express.Request} req - Express request object
         * @param {express.Response} res - Express response object
         */
        this.routes.post("/:id", AuthenticationController.restrict(["admin"]), (req, res) => {
            AdminUserController.#handleUserManagement(req, res);
        });
    }

    /**
     * Renders the admin user management page.
     * 
     * Fetches all users and, if an ID is provided, selects a user for editing.
     * 
     * @private
     * @param {express.Request} req - Express request object
     * @param {express.Response} res - Express response object
     * @return {Promise<void>} Resolves when the page is rendered
     */
    static async #renderAdminUser(req, res) {
        const selectedUserId = req.params.id;

        try {
            const users = await UserModel.getAll();
            const selectedUser =
                users.find(u => u.id == selectedUserId) ??
                { id: null, firstName: "", lastName: "", email: "", password: "", role: "member" };

            res.render("admin-user.ejs", {
                users,
                selectedUser,
                role: "admin"
            });
        } catch (error) {
            console.error(error);
            res.render("status.ejs", {
                status: "Error",
                message: "Could not load users."
            });
        }
    }

    /**
     * Handles create, update, and delete actions for users from the admin form.
     * 
     * - **Create:** Adds a new user with a hashed password.
     * - **Update:** Updates an existing user. Keeps existing password if not provided.
     * - **Delete:** Removes a user from the database.
     * 
     * @private
     * @param {express.Request} req - Express request object containing form data
     * @param {express.Response} res - Express response object used to redirect or render status messages
     * @return {void}
     */
    static #handleUserManagement(req, res) {
        const selectedUserId = req.params.id || req.body.id;
        const formData = req.body;
        const action = formData.action;

        if (action === "create") {
            const hashedPassword = bcrypt.hashSync(formData.password);
            const user = new UserModel(
                null,
                formData.firstName,
                formData.lastName,
                formData.email,
                hashedPassword,
                formData.role
            );

            UserModel.create(user)
                .then(() => res.redirect("/users"))
                .catch(error => {
                    console.error(error);
                    res.render("status.ejs", { status: "Database Error", message: "The user could not be created." });
                });

        } else if (action === "update") {
            if (!selectedUserId) return res.render("status.ejs", { status: "Update Failed", message: "No user selected." });

            // Use existing password if the form password is blank
            const passwordPromise = (!formData.password || formData.password.trim() === "")
                ? UserModel.getById(selectedUserId).then(u => u.password)
                : Promise.resolve(bcrypt.hashSync(formData.password));

            passwordPromise
                .then(passwordToUse => {
                    const user = new UserModel(
                        selectedUserId,
                        formData.firstName,
                        formData.lastName,
                        formData.email,
                        passwordToUse,
                        formData.role
                    );
                    return UserModel.update(user);
                })
                .then(result => {
                    if (result.affectedRows > 0) res.redirect("/users");
                    else res.render("status.ejs", { status: "User Update Failed", message: "The user could not be found." });
                })
                .catch(error => {
                    console.error(error);
                    res.render("status.ejs", { status: "Database Error", message: "The user could not be updated." });
                });

        } else if (action === "delete") {
            UserModel.delete(selectedUserId)
                .then(result => {
                    if (result.affectedRows > 0) res.redirect("/users");
                    else res.render("status.ejs", { status: "User Deletion Failed", message: "The user could not be found." });
                })
                .catch(error => {
                    console.error(error);
                    res.render("status.ejs", { status: "Database Error", message: "The user could not be deleted." });
                });

        } else {
            res.render("status.ejs", { status: "Invalid Action", message: "The form doesn't support this action." });
        }
    }

}
