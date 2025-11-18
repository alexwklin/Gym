import express from "express";
import { body, validationResult } from "express-validator";
import sanitizeHtml from "sanitize-html";
import { AuthenticationController } from "./AuthenticationController.mjs";
import { LocationModel } from "../models/LocationModel.mjs";

/**
 * Controller for managing admin locations.
 * Provides routes for listing, creating, updating, and deleting locations.
 */
export class AdminLocationController {
    
    /**
     * The routes defined by AdminLocationController for managing admin locations.
     * @type {express.Router}
     */
    static routes = express.Router();

    static {
        // --- List locations or select a specific location ---
        this.routes.get(
            "/",
            AuthenticationController.restrict(["admin"]),
            (req, res) => AdminLocationController.#renderAdminLocations(req, res)
        );

        this.routes.get(
            "/:id",
            AuthenticationController.restrict(["admin"]),
            (req, res) => AdminLocationController.#renderAdminLocations(req, res)
        );

        // --- Create, update, or delete location ---
        this.routes.post(
            "/",
            AuthenticationController.restrict(["admin"]),
            this.validateLocation(),
            (req, res) => AdminLocationController.#handleLocationManagement(req, res)
        );

        this.routes.post(
            "/:id",
            AuthenticationController.restrict(["admin"]),
            this.validateLocation(),
            (req, res) => AdminLocationController.#handleLocationManagement(req, res)
        );
    }

    /**
     * Returns middleware for validating location input and protecting against XSS.
     * Validates `center` and `room` fields.
     * @returns {import("express").Handler[]} Array of Express middleware for validation
     */
    static validateLocation() {
        return [
            body("center")
                .trim()
                .isLength({ min: 3, max: 100 })
                .withMessage("Center name must be between 3 and 100 characters")
                .custom((value) => {
                    const sanitized = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
                    if (sanitized !== value) {
                        throw new Error("Center contains forbidden HTML or script content. Submission blocked.");
                    }
                    return true;
                }),

            body("room")
                .trim()
                .isLength({ min: 1, max: 50 })
                .withMessage("Room must be between 1 and 50 characters")
                .custom((value) => {
                    const sanitized = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
                    if (sanitized !== value) {
                        throw new Error("Room contains forbidden HTML or script content. Submission blocked.");
                    }
                    return true;
                })
        ];
    }

     /**
     * Render the admin locations page.
     * If a location ID is provided in params, selects that location; otherwise shows default.
     * @private
     * @param {import("express").Request} req - Express request object
     * @param {import("express").Response} res - Express response object
     * @returns {Promise<void>} Renders the admin locations page or an error page
     */
    static async #renderAdminLocations(req, res) {
        const selectedId = req.params.id;

        try {
            const locations = await LocationModel.getAll();
            const selectedLocation =
                locations.find(l => l.id == selectedId) ??
                { id: null, center: "", room: "", deleted: 0 };

            res.render("admin-location.ejs", {
                locations,
                selectedLocation,
                role: "admin"
            });
        } catch (error) {
            console.error(error);
            res.render("status.ejs", {
                status: "Error",
                message: "Could not load locations."
            });
        }
    }

    /**
     * Handle creation, updating, or deletion of a location based on request body.
     * Validates input and performs the requested action.
     * @private
     * @param {import("express").Request} req - Express request object containing body data
     * @param {import("express").Response} res - Express response object
     * @returns {Promise<void>} Redirects to admin locations page or renders an error page
     */
    static async #handleLocationManagement(req, res) {
  const { id, center, room, action } = req.body;

  // ✅ Skip validation check if action is delete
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
      await LocationModel.create(center, room);
    } else if (action === "update" && id) {
      await LocationModel.update(id, center, room);
    } else if (action === "delete" && id) {
      await LocationModel.delete(id);
    }
    res.redirect("/admin/locations");
  } catch (error) {
    console.error(error);
    res.render("status.ejs", {
      status: "Error",
      message: "Could not process location."
    });
  }
}

}
