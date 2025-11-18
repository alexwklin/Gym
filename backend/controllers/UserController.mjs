import express from "express"
import bcrypt from "bcryptjs"
import { UserModel } from "../models/UserModel.mjs"
import { AuthenticationController } from "./AuthenticationController.mjs"

/**
 * Controller for handling all user-related routes.
 * 
 * Supports:
 * - Public sign-up (`/join`)
 * - Profile viewing and updates (`/profile`)
 * - Admin user management (`/users`)
 */
export class UserController {
    
    /**
     * The routes defined by the UserController
     */
    static routes = express.Router()

    static {

        // Public: render join_us.ejs
        this.routes.get("/join", this.viewJoinUs);

        // Public: handle sign-up
        this.routes.post("/join", this.handleJoinUs);

        // Profile routes (logged-in users only)
        this.routes.get(
            "/profile",
            AuthenticationController.restrict(["admin", "trainer", "member"]),
            this.viewProfile
        );

        this.routes.post(
            "/profile",
            AuthenticationController.restrict(["admin", "trainer", "member"]),
            this.handleProfileUpdate
        );

        // Admin-restricted routes
        this.routes.get(
            "/",
            AuthenticationController.restrict(["admin"]),
            this.viewUserManagement
        );

        this.routes.get(
            "/:id",
            AuthenticationController.restrict(["admin"]),
            this.viewUserManagement
        );

        this.routes.post(
            "/",
            AuthenticationController.restrict(["admin"]),
            this.handleUserManagement
        );

        this.routes.post(
            "/:id",
            AuthenticationController.restrict(["admin"]),
            this.handleUserManagement
        );
    }

    /**
     * Admin: Render the user management view showing all users
     * and a selected user (for editing or viewing details).
     *
     * @param {express.Request} req - Express request object containing optional user ID in params.
     * @param {express.Response} res - Express response object for rendering the admin-user page.
     * @returns {Promise<void>} Resolves when the view is rendered.
     */
    static viewUserManagement(req, res) {
        const selectedUserId = req.params.id;

        UserModel.getAll()
            .then(users => {
                const selectedUser = users.find(e => e.id == selectedUserId)
                    ?? new UserModel(null, "", "", "", "", "");

                res.render("admin-user.ejs", {
                    users,
                    selectedUser,
                    role: "admin",
                });
            })
            .catch(error => {
                console.error(error);
                res.render("status.ejs", {
                    status: "Error",
                    message: "Could not load users."
                });
            });
    }

    /**
     * Admin: Handle create, update, or delete operations for users.
     *
     * @param {express.Request} req - Express request object containing form data and optional user ID in params.
     * @param {express.Response} res - Express response object for redirecting or rendering error messages.
     * @returns {Promise<void>} Resolves when the operation is completed.
     */
    static handleUserManagement(req, res) {
        const selectedUserId = req.params.id;
        const formData = req.body;
        const action = formData.action;

        const user = new UserModel(
            selectedUserId,
            formData["firstName"],
            formData["lastName"],
            formData["useremail"],
            formData["password"],
            formData["role"]
        );

        // Hash if not already hashed
        if (user.password && !user.password.startsWith("$2a")) {
            user.password = bcrypt.hashSync(user.password);
        }

        if (action == "create") {
            UserModel.create(user)
                .then(() => res.redirect("/users"))
                .catch(error => {
                    res.render("status.ejs", {
                        status: "Database Error",
                        message: "The user could not be created.",
                    });
                    console.error(error);
                });

        } else if (action == "update") {
            UserModel.update(user)
                .then(result => {
                    if (result.affectedRows > 0) {
                        res.redirect("/users");
                    } else {
                        res.render("status.ejs", {
                            status: "User Update Failed",
                            message: "The user could not be found.",
                        });
                    }
                })
                .catch(error => {
                    res.render("status.ejs", {
                        status: "Database Error",
                        message: "The user could not be updated.",
                    });
                    console.error(error);
                });

        } else if (action == "delete") {
            UserModel.delete(user.id)
                .then(result => {
                    if (result.affectedRows > 0) {
                        res.redirect("/users");
                    } else {
                        res.render("status.ejs", {
                            status: "User Deletion Failed",
                            message: "The user could not be found.",
                        });
                    }
                })
                .catch(error => {
                    res.render("status.ejs", {
                        status: "Database Error",
                        message: "The user could not be deleted.",
                    });
                    console.error(error);
                });

        } else {
            res.render("status.ejs", {
                status: "Invalid Action",
                message: "The form doesn't support this action.",
            });
        }
    }

    /**
     * Public: Render join_us.ejs
     * @type {express.RequestHandler}
     */
    static viewJoinUs(req, res) {
        res.render("join_us.ejs");
    }

    /**
     * Public: Handle sign-up form submission
     * @type {express.RequestHandler}
     */
    static handleJoinUs(req, res) {
        const formData = req.body;

        // Check passwords match
        if (formData.password !== formData.confirmPassword) {
            return res.render("status.ejs", {
                status: "Sign-Up Failed",
                message: "Passwords do not match.",
            });
        }

        const user = new UserModel(
            null,
            formData["firstName"],
            formData["lastName"],
            formData["useremail"],
            bcrypt.hashSync(formData["password"]),
            formData["role"] || "member"
        );

        UserModel.create(user)
            .then(() => {
                res.render("status.ejs", {
                    status: "Sign-Up Successful",
                    message: "Your account has been created. You can now log in.",
                });
            })
            .catch(error => {
                res.render("status.ejs", {
                    status: "Database Error",
                    message: "Could not create account. Email may already be in use.",
                });
                console.error(error);
            });
    }

    /**
     * Logged-in users: Render the profile page.
     *
     * @param {express.Request} req - Express request object containing authenticated user info.
     * @param {express.Response} res - Express response object for rendering the profile view.
     * @returns {Promise<void>} Resolves when profile is rendered.
     */
    static viewProfile(req, res) {
        UserModel.getById(req.authenticatedUser.id)
            .then(user => {
                res.render("profile.ejs", { user });
            })
            .catch(error => {
                console.error(error);
                res.render("status.ejs", {
                    status: "Error",
                    message: "Could not load profile."
                });
            });
    }

    /**
     * Logged-in users: Handle profile update form submissions.
     * 
     * If the password is left blank, the existing password is retained.
     *
     * @param {express.Request} req - Express request object containing profile form data.
     * @param {express.Response} res - Express response object for rendering update status.
     * @returns {Promise<void>} Resolves when profile update is processed.
     */
    static handleProfileUpdate(req, res) {
        const formData = req.body;

        // If password is blank, keep existing one
        if (!formData.password) {
            UserModel.getById(req.authenticatedUser.id)
                .then(existingUser => {
                    // Ensure id and role are preserved for the update
                    formData.id = existingUser.id;
                    formData.role = existingUser.role;
                    formData.password = existingUser.password; // already hashed
                    // Call private helper using class name to avoid 'this' binding issues
                    UserController.#updateUserData(formData, res);
                })
                .catch(error => {
                    console.error(error);
                    res.render("status.ejs", {
                        status: "Error",
                        message: "Could not update profile"
                    });
                });
        } else {
            // Password change requested — confirm match and hash
            if (formData.password !== formData.confirmPassword) {
                return res.render("status.ejs", {
                    status: "Update Failed",
                    message: "Passwords do not match."
                });
            }

            // Hash new password synchronously (consistent with rest of code)
            formData.password = bcrypt.hashSync(formData.password);

            // Preserve role and id from DB (prevent role elevation)
            UserModel.getById(req.authenticatedUser.id)
                .then(existingUser => {
                    formData.id = existingUser.id;
                    formData.role = existingUser.role;
                    UserController.#updateUserData(formData, res);
                })
                .catch(error => {
                    console.error(error);
                    res.render("status.ejs", {
                        status: "Error",
                        message: "Could not update profile"
                    });
                });
        }
    }

    /**
     * Private helper to update a user's data in the database.
     *
     * @param {Object} formData - The form data containing updated user details.
     * @param {express.Response} res - Express response object for rendering update result.
     * @returns {Promise<void>} Resolves when the update is completed.
     * @private
     */
    static #updateUserData(formData, res) {
        const updatedUser = new UserModel(
            formData.id,
            formData.firstName,
            formData.lastName,
            formData.useremail,
            formData.password,
            formData.role
        );

        UserModel.update(updatedUser)
            .then(result => {
                if (result.affectedRows > 0) {
                    res.render("status.ejs", {
                        status: "Profile Updated",
                        message: "Your profile changes have been saved.",
                        showBack: true
                    });
                } else {
                    res.render("status.ejs", {
                        status: "Update Failed",
                        message: "No profile changes were made.",                        
                        showBack: true
                    });
                }
            })
            .catch(error => {
                console.error(error);
                res.render("status.ejs", {
                    status: "Database Error",
                    message: "Could not update profile",
                    showBack: true
                });
            });
    }
}
