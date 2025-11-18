import express from "express";
import session from "express-session";
import { USER_ROLE_ADMIN, USER_ROLE_TRAINER, USER_ROLE_MEMBER, UserModel } from "../models/UserModel.mjs";
import bcrypt from "bcryptjs";

/**
 * AuthenticationController
 *
 * Manages all authentication and session-related functionality for the application.
 *
 * This includes:
 * - Handling login and logout processes
 * - Managing user sessions
 * - Enforcing role-based access control
 * - Providing middleware to populate `req.authenticatedUser` for use in routes
 */
export class AuthenticationController {
  /** @type {express.Router} Express middleware router (for session & auth provider) */
  static middleware = express.Router();

  /** @type {express.Router} Express routes for login/logout endpoints */
  static routes = express.Router();

  static {
    /**
     * Session configuration middleware.
     * Stores session in-memory (development use).
     */
    this.middleware.use(session({
      secret: "9c55abf5-111d-4235-b8d8-07c3463999e7",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: false,
        httpOnly: true
      }
    }));

    // Attach session authentication provider
    this.middleware.use(this.#sessionAuthenticationProvider);

    // Authentication routes
    this.routes.get("/", this.viewLogin);
    this.routes.post("/", this.handleLogin);

    this.routes.delete("/", this.handleLogout);
    this.routes.get("/logout", this.handleLogout);
  }

  /**
   * Middleware: Populates `req.authenticatedUser` if the session contains a valid `userId`.
   * 
   * If no valid user is found, clears the session and request authentication fields.
   *
   * @private
   * @param {express.Request} req - Express request object
   * @param {express.Response} res - Express response object
   * @param {express.NextFunction} next - Next middleware function
   * @returns {Promise<void>} Resolves when authentication is processed
   */
  static async #sessionAuthenticationProvider(req, res, next) {
    if (req.session.userId && !req.authenticatedUser) {
      try {
        const user = await UserModel.getById(req.session.userId);
        if (!user) {
          req.session.userId = null;
          req.session.user = null;
          req.authenticatedUser = null;
        } else {
          req.authenticatedUser = user;
          req.session.user = user;
        }
      } catch (error) {
        console.error("Failed to authenticate user session - " + error);
      }
    }
    next();
  }

  /**
   * GET /login
   * 
   * Renders the login page where users can enter their email and password.
   *
   * @param {express.Request} req - Express request object
   * @param {express.Response} res - Express response object
   * @returns {void}
   */
  static viewLogin(req, res) {
    res.render("login.ejs");
  }

  /**
   * POST /login
   * 
   * Handles user login attempts by validating the provided credentials.
   * 
   * If the login is successful:
   * - Saves the user object to the session
   * - Redirects to the appropriate page based on the user's role
   * 
   * If login fails:
   * - Renders a status page with an appropriate error message
   *
   * @param {express.Request} req - Express request object containing login form data
   * @param {express.Response} res - Express response object
   * @returns {Promise<void>} Resolves after login attempt is processed
   */
  static async handleLogin(req, res) {
    const contentType = req.get("Content-Type");
    const input_email = req.body["input_email"];
    const input_password = req.body["input_password"];

    if (contentType !== "application/x-www-form-urlencoded") {
      return res.status(400).render("status.ejs", {
        status: "Bad Request.",
        message: "Unsupported content type.",
        user: req.session.user,
        showBack: true
      });
    }

    try {
      const user = await UserModel.getByEmail(input_email);
      if (!user) {
        return res.status(401).render("status.ejs", {
          status: "Authentication Failed.",
          message: "Invalid credentials.",
          user: req.session.user,
          showBack: true
        });
      }

      const isCorrectPassword = await bcrypt.compare(input_password, user.password);

      if (isCorrectPassword) {
        req.session.userId = user.id;
        req.session.user = user;

        console.log("Login success:", { savedUserId: req.session.userId, savedUser: req.session.user });

        // Redirect based on role
        if (user.role === USER_ROLE_ADMIN) {
          res.redirect("/admin/users");
        } else if (user.role === USER_ROLE_TRAINER) {
          res.redirect("/trainer/sessions");
        } else if (user.role === USER_ROLE_MEMBER) {
          res.redirect("/sessions");
        } else {
          res.redirect("/");
        }
      } else {
        res.status(400).render("status.ejs", {
          status: "Authentication Failed.",
          message: "Invalid credentials.",
          user: req.session.user,
          showBack: true
        });
      }
    } catch (error) {
      console.error(error);
      res.status(500).render("status.ejs", {
        status: "Authentication Failed.",
        message: "Invalid credentials.",
        user: req.session.user,
        showBack: true
      });
    }
  }

  /**
   * DELETE /logout or GET /logout
   * 
   * Logs out the user by destroying their session.
   * 
   * - If the session exists, it is destroyed and a success message is shown.
   * - If there is no session, a 401 response is sent with an appropriate error message.
   *
   * @param {express.Request} req - Express request object
   * @param {express.Response} res - Express response object
   * @returns {void}
   */
  static handleLogout(req, res) {
    if (req.session.userId) {
      req.session.destroy(err => {
        if (err) {
          return res.status(500).render("status.ejs", {
            status: "Logout Failed.",
            message: "There was an error logging you out.",
            user: req.session.user,
            showBack: true
          });
        }

        res.status(200).render("status.ejs", {
          status: "Logged out successfully.",
          message: "You have been logged out.",  
          redirectTo: "/",          // 👈 send them to home/login
         backLabel: "Login"          
        });
      });
    } else {
      res.status(401).render("status.ejs", {
        status: "Unauthenticated.",
        message: "Please login to access the requested resource.",
        user: req.session.user,
        redirectTo: "/",          // 👈 send them to home/login
        backLabel: "Login"  
      });
    }
  }

  /**
   * Restricts access to specific routes based on user roles.
   * 
   * This middleware checks:
   * 1. If a user is authenticated (`req.authenticatedUser` exists).
   * 2. If the user's role is included in the allowed roles list.
   * 
   * If the user is not authenticated or their role is not allowed:
   * - A 401 or 403 status page is rendered, respectively.
   *
   * **Example Usage:**
   * ```js
   * app.get("/admin", AuthenticationController.restrict([USER_ROLE_ADMIN]), (req, res) => {
   *   res.send("Admin area");
   * });
   * ```
   *
   * @param {string[]} allowedRoles - Array of allowed user role strings
   * @returns {function} Express middleware function for access control
   */
  static restrict(allowedRoles) {
    return function (req, res, next) {
      console.log("🔐 Restrict check:", {
        sessionUserId: req.session.userId,
        authenticatedUser: req.authenticatedUser
      });

      if (req.authenticatedUser) {
        if (allowedRoles.includes(req.authenticatedUser.role)) {
          next();
        } else {
          res.status(403).render("status.ejs", {
            status: "Access Forbidden.",
            message: "Role does not have access to the requested resource.",
            user: req.session.user,
            showBack: true
          });
        }
      } else {
        res.status(401).render("status.ejs", {
          status: "Unauthenticated.",
          message: "Please login to access the requested resource.",
          user: req.session.user,
          redirectTo: "/",          
          backLabel: "Login"  
        });
      }
    };
  }
}
