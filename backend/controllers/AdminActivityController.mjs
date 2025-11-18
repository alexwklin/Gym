import express from "express";
import { body, validationResult } from "express-validator";
import sanitizeHtml from "sanitize-html";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { ActivityModel } from "../models/ActivityModel.mjs";


/**
 * Controller for managing admin activity routes.
 * 
 * This class handles routes for viewing, creating, updating, and deleting activities.
 * It includes validation, XSS protection, and role-based access control.
 */
export class AdminActivityController {
  /** @type {express.Router} */
  static routes = express.Router();

  static {
    this.routes.get(
      "/",
      AuthenticationController.restrict(["admin"]),
      (req, res) => AdminActivityController.#renderAdminActivities(req, res)
    );

    this.routes.get(
      "/:id",
      AuthenticationController.restrict(["admin"]),
      (req, res) => AdminActivityController.#renderAdminActivities(req, res)
    );

    this.routes.post(
      "/",
      AuthenticationController.restrict(["admin"]),
      this.validateActivity(),
      (req, res) => AdminActivityController.#handleActivityManagement(req, res)
    );

    this.routes.post(
      "/:id",
      AuthenticationController.restrict(["admin"]),
      this.validateActivity(),
      (req, res) => AdminActivityController.#handleActivityManagement(req, res)
    );
  }

  /**
   * Provides validation and XSS protection for activity inputs.
   * 
   * Ensures that:
   * - The `name` field has a valid length and no malicious HTML.
   * - The `description` field has a valid length and only allows safe tags.
   *
   * @return {Array} An array of express-validator middleware functions.
   */
  static validateActivity() {
    return [
      body("name")
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage("Activity name must be between 3 and 100 characters")
        .custom((value) => {
          const sanitized = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
          if (sanitized !== value) {
            throw new Error("Activity name contains forbidden HTML or script content. Submission blocked.");
          }
          return true;
        }),

      body("description")
        .trim()
        .isLength({ min: 5, max: 2000 })
        .withMessage("Activity description must be between 5 and 2000 characters")
        .custom((value) => {
          const sanitized = sanitizeHtml(value, {
            allowedTags: ["b","i","em","strong","u","p","ul","ol","li","br"],
            allowedAttributes: {}
          });
          if (sanitized !== value) {
            throw new Error("Activity description contains forbidden HTML or script content. Submission blocked.");
          }
          return true;
        })
    ];
  }

   /**
   * Renders the admin activities page with a list of all activities.
   * 
   * If an `id` is provided in the request parameters, it selects that activity
   * for editing. Otherwise, it defaults to a new empty activity.
   *
   * @private
   * @param {express.Request} req - The Express request object containing route parameters.
   * @param {express.Response} res - The Express response object for rendering the view.
   * @return {Promise<void>} Resolves when the view has been rendered.
   */
  static async #renderAdminActivities(req, res) {
    const selectedId = req.params.id;

    try {
      const activities = await ActivityModel.getAll();
      const selectedActivity =
        activities.find(a => a.id == selectedId) ?? 
        { id: null, name: "", description: "", deleted: 0 };

      res.render("admin-activity.ejs", {
        activities,
        selectedActivity,
        role: "admin"
      });
    } catch (error) {
      console.error(error);
      res.render("status.ejs", {
        status: "Error",
        message: "Could not load activities."
      });
    }
  }

  /**
   * Handles creation, updating, and deletion of activities.
   * 
   * - Validates input and checks for errors.
   * - Creates a new activity if `action` is "create".
   * - Updates an existing activity if `action` is "update" and an `id` is provided.
   * - Deletes an activity if `action` is "delete" and an `id` is provided.
   *
   * @private
   * @param {express.Request} req - The Express request object containing form data.
   * @param {express.Response} res - The Express response object for rendering or redirecting.
   * @return {Promise<void>} Resolves when the activity has been processed and response sent.
   */
  static async #handleActivityManagement(req, res) {
  const { id, name, description, action } = req.body;

  // ✅ Skip validation error check if deleting
  if (action !== "delete") {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).render("status.ejs", {
        status: "Validation Error",
        message: errors.array().map(e => e.msg).join(", "),
        user: req.session.user,
        showBack: true
      });
    }
  }

  try {
    if (action === "create") {
      await ActivityModel.create(name, description);
    } else if (action === "update" && id) {
      await ActivityModel.update(id, name, description);
    } else if (action === "delete" && id) {
      await ActivityModel.delete(id);
    }
    res.redirect("/admin/activities");
  } catch (error) {
    console.error(error);
    res.render("status.ejs", {
      status: "Error",
      message: "Could not process activity."
    });
  }
}

}
