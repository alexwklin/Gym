import express from "express";
import { ActivityModel } from "../../models/ActivityModel.mjs";

export class APIActivityController {
  static routes = express.Router();

  static {
    // GET /api/activity
    this.routes.get("/", this.getActivities);
    // You could later add POST, PATCH, DELETE if needed
  }

  /**
   * @openapi
   * /api/activity:
   *   get:
   *     summary: "Get all activities"
   *     description: "Retrieves all active (non-deleted) activities sorted by name."
   *     tags: [Activities]
   *     responses:
   *       '200':
   *         description: "List of activities"
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *                 properties:
   *                   id:
   *                     type: integer
   *                     example: 1
   *                   name:
   *                     type: string
   *                     example: "Yoga"
   *                   description:
   *                     type: string
   *                     example: "A relaxing session focusing on flexibility"
   *       '500':
   *         $ref: "#/components/responses/Error"
   */
  static async getActivities(req, res) {
    try {
      const activities = await ActivityModel.getAll(false);
      res.status(200).json(activities);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: "Failed to fetch activities",
        errors: [err.message || err]
      });
    }
  }
}
