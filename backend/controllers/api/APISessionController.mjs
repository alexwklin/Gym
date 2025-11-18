import express from "express";
import { DateTime } from "luxon";
import { Builder as XMLBuilder } from "xml2js";
import { SessionModel } from "../../models/SessionModel.mjs";

export class APISessionController {
    static routes = express.Router();

    static {
        this.routes.get("/", this.getSessions);
        this.routes.get("/:id", this.getSessionById);
        this.routes.post("/", this.createSession);
        this.routes.patch("/:id", this.updateSession);
        this.routes.delete("/:id", this.deleteSession);
        this.routes.get("/trainer/:trainerId", this.getTrainerSessions);
        this.routes.get("/trainer/:trainerId/export", this.exportTrainerSessionsXML);
    }

    /** Helper: convert ISO 8601 → MySQL DATETIME (YYYY-MM-DD HH:mm:ss) */
    static toMySQLDatetime(isoString) {
        if (!isoString) return null;
        const d = new Date(isoString);
        if (isNaN(d)) return null;
        return d.toISOString().slice(0, 19).replace("T", " ");
    }

   /**
   * @openapi
   * /api/session:
   *   post:
   *     summary: "Create a new session"
   *     description: "Creates a new gym session with activity, trainer, location, and start/end times."
   *     tags: [Sessions]
   *     security:
   *       - ApiKey: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/SessionCreate"
   *     responses:
   *       '201':
   *         description: "Session successfully created"
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - id
   *                 - message
   *               properties:
   *                 id:
   *                   type: integer
   *                   example: 12
   *                 message:
   *                   type: string
   *                   example: "Session created"
   *       '500':
   *         $ref: "#/components/responses/Error"
   */
  static async createSession(req, res) {
    try {
      const { activityId, trainerId, locationId, startTime, endTime, maxCapacity, deleted } = req.body;

      // Convert ISO to MySQL DATETIME
      const toMySQLDatetime = (isoString) =>
        new Date(isoString).toISOString().slice(0, 19).replace("T", " ");

      const session = {
        activityId,
        trainerId,
        locationId,
        startTime: toMySQLDatetime(startTime),
        endTime: toMySQLDatetime(endTime),
        maxCapacity: Number(maxCapacity),
        deleted: Boolean(deleted)
      };

      const result = await SessionModel.create(session);

      // Return OpenAPI-safe 201 response
      res.status(201).json({
        message: "Session created",
        id: result.insertId
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: "Failed to create session",
        errors: [err.message]
      });
    }
  }

/**
 * @openapi
 * /api/session:
 *   get:
 *     summary: "Get all sessions"
 *     description: "Retrieves all sessions with optional filtering by trainerId, activityId, or date range."
 *     tags: [Sessions]
 *     parameters:
 *       - name: trainerId
 *         in: query
 *         description: "Filter sessions by trainer ID"
 *         required: false
 *         schema:
 *           type: integer
 *       - name: activityId
 *         in: query
 *         description: "Filter sessions by activity ID"
 *         required: false
 *         schema:
 *           type: integer
 *       - name: startDate
 *         in: query
 *         required: false
 *         description: "Only include sessions starting on or after this date (YYYY-MM-DD)"
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-11-01"
 *       - name: endDate
 *         in: query
 *         required: false
 *         description: "Only include sessions starting on or before this date (YYYY-MM-DD)"
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-11-30"
 *     responses:
 *       '200':
 *         description: "List of sessions with joined information"
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/SessionResponse"
 *       '500':
 *         $ref: "#/components/responses/Error"
 */
static async getSessions(req, res) {
    try {
        const { trainerId, activityId, startDate, endDate } = req.query;

        // Build filters object
        const filters = {};
        if (trainerId) filters.trainerId = parseInt(trainerId, 10);
        if (activityId) filters.activityId = parseInt(activityId, 10);
        if (startDate) filters.startDate = startDate;
        if (endDate) filters.endDate = endDate;

        const sessions = await SessionModel.getAll(filters);

        const formatted = sessions.map(s => {
            const startTime = s.startTime
                ? DateTime.fromJSDate(new Date(s.startTime), { zone: "Australia/Brisbane" })
                    .toISO({ suppressMilliseconds: true })
                : null;

            const endTime = s.endTime
                ? DateTime.fromJSDate(new Date(s.endTime), { zone: "Australia/Brisbane" })
                    .toISO({ suppressMilliseconds: true })
                : null;

            return {
                id: s.id,
                activityId: s.activityId,
                trainerId: s.trainerId,
                locationId: s.locationId,
                startTime,
                endTime,
                maxCapacity: s.maxCapacity,
                deleted: Boolean(s.deleted),
                activityName: s.activity_name,
                trainerFirstName: s.trainer_first_name,
                trainerLastName: s.trainer_last_name,
                center: s.center,
                room: s.room,
            };
        });

        res.status(200).json(formatted);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Failed to load sessions", errors: [error.message || error] });
    }
}

  /**
   * @openapi
   * /api/session/trainer/{trainerId}:
   *   get:
   *     summary: "Get all sessions for a specific trainer"
   *     description: |
   *       Retrieves all sessions associated with a given trainer.
   *       You can optionally filter by a start and/or end date range using query parameters.
   *     tags:
   *       - Sessions
   *     security:
   *       - ApiKey: []
   *     parameters:
   *       - name: trainerId
   *         in: path
   *         required: true
   *         description: "The trainer's user ID"
   *         schema:
   *           type: integer
   *           example: 3
   *       - name: startDate
   *         in: query
   *         required: false
   *         description: "Optional: only include sessions starting on or after this date (YYYY-MM-DD)"
   *         schema:
   *           type: string
   *           format: date
   *           example: "2025-11-01"
   *       - name: endDate
   *         in: query
   *         required: false
   *         description: "Optional: only include sessions starting on or before this date (YYYY-MM-DD)"
   *         schema:
   *           type: string
   *           format: date
   *           example: "2025-11-30"
   *     responses:
   *       '200':
   *         description: "List of sessions belonging to the specified trainer"
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: "#/components/schemas/SessionResponse"
   *       '400':
   *         description: "Invalid trainer ID or malformed query parameters"
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               required:
   *                 - message
   *               properties:
   *                 message:
   *                   type: string
   *                   example: "Invalid trainer ID"
   *       '401':
   *         $ref: "#/components/responses/Unauthorized"
   *       '500':
   *         $ref: "#/components/responses/Error"
   */


static async getTrainerSessions(req, res) {
  try {
    const trainerId = parseInt(req.params.trainerId, 10);
    if (isNaN(trainerId)) {
      return res.status(400).json({ message: "Invalid trainer ID" });
    }

    const { startDate, endDate } = req.query;
    const filters = { trainerId, startDate, endDate };

    const sessions = await SessionModel.getAll(filters);

    const formatted = sessions.map(s => {
      // Convert SQL datetime (without timezone info) into Brisbane local ISO
      const startTime = s.startTime
        ? DateTime.fromJSDate(new Date(s.startTime), { zone: "Australia/Brisbane" })
            .toISO({ suppressMilliseconds: true })
        : null;

      const endTime = s.endTime
        ? DateTime.fromJSDate(new Date(s.endTime), { zone: "Australia/Brisbane" })
            .toISO({ suppressMilliseconds: true })
        : null;

      return {
        id: s.id,
        activityId: s.activityId,
        trainerId: s.trainerId,
        locationId: s.locationId,
        startTime,
        endTime,
        maxCapacity: s.maxCapacity,
        deleted: Boolean(s.deleted),
        activityName: s.activity_name,
        trainerFirstName: s.trainer_first_name,
        trainerLastName: s.trainer_last_name,
        center: s.center,
        room: s.room,
      };
    });

    res.status(200).json(formatted);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to load trainer sessions",
      errors: [error.message || error],
    });
  }
}

/**
 * @openapi
 * /api/session/trainer/{trainerId}/export:
 *   get:
 *     summary: "Export trainer sessions in XMLformat"
 *     description: |
 *       Returns all sessions for the specified trainer in XML format.
 *       The exported file can be used for calendar integrations or record keeping.
 *       Supports optional `startDate` and `endDate` query parameters for filtering.
 *     tags:
 *       - Sessions
 *     security:
 *       - ApiKey: []
 *     parameters:
 *       - name: trainerId
 *         in: path
 *         required: true
 *         description: "The trainer's user ID"
 *         schema:
 *           type: integer
 *           example: 3
 *       - name: startDate
 *         in: query
 *         required: false
 *         description: "Filter sessions starting on or after this date (YYYY-MM-DD)"
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-11-01"
 *       - name: endDate
 *         in: query
 *         required: false
 *         description: "Filter sessions starting on or before this date (YYYY-MM-DD)"
 *         schema:
 *           type: string
 *           format: date
 *           example: "2025-11-30"
 *     responses:
 *       '200':
 *         description: "Trainer sessions XML export"
 *         content:
 *           text/xml:
 *             schema:
 *               type: array
 *               xml:
 *                 name: sessions
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: integer
 *                     example: 102
 *                   activity:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         example: 7
 *                       name:
 *                         type: string
 *                         example: "Yoga Basics"
 *                   trainer:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         example: 3
 *                       first_name:
 *                         type: string
 *                         example: "Sophie"
 *                       last_name:
 *                         type: string
 *                         example: "Lee"
 *                   start_time:
 *                     type: string
 *                     format: date-time
 *                     example: "2025-11-15T09:00:00+10:00"
 *                   end_time:
 *                     type: string
 *                     format: date-time
 *                     example: "2025-11-15T10:00:00+10:00"
 *                   location:
 *                     type: object
 *                     properties:
 *                       center:
 *                         type: string
 *                         example: "High Street Gym"
 *                       room:
 *                         type: string
 *                         example: "Studio A"
 *       '400':
 *         description: "Invalid trainer ID or bad request"
 *       '401':
 *         $ref: "#/components/responses/Unauthorized"
 *       '500':
 *         $ref: "#/components/responses/Error"
 */
static async exportTrainerSessionsXML(req, res) {
  try {
    const trainerId = parseInt(req.params.trainerId, 10);
    if (isNaN(trainerId)) {
      return res.status(400).json({ message: "Invalid trainer ID" });
    }

    const { startDate, endDate } = req.query;
    const filters = { trainerId, startDate, endDate };

    console.log("📤 Exporting sessions for trainer:", trainerId, "Filters:", filters);

    const sessions = await SessionModel.getAll(filters);
    console.log(`📊 Found ${sessions.length} sessions for trainer ${trainerId}`);

    if (!sessions.length) {
      return res.status(404).json({ message: "No sessions found for this trainer" });
    }

    const formattedSessions = sessions.map(s => ({
      id: s.id,
      activityId: s.activityId,
      activityName: s.activity_name,
      trainerId: s.trainerId,
      trainerFirstName: s.trainer_first_name,
      trainerLastName: s.trainer_last_name,
      locationId: s.locationId,
      center: s.center,
      room: s.room,
      startTime: s.startTime,
      endTime: s.endTime,
      maxCapacity: s.maxCapacity,
      deleted: Boolean(s.deleted)
    }));

    res.set("Content-Type", "text/xml");
    res.set(
      "Content-Disposition",
      `attachment; filename="trainer_${trainerId}_sessions.xml"`
    );

    // ✅ Render XML using EJS template
    res.status(200).render("xml/trainersessions.xml.ejs", {
      sessions: formattedSessions,
    });
  } catch (error) {
    console.error("❌ Failed to export trainer sessions XML:", error);
    res.status(500).json({
      message: "Failed to export trainer sessions XML",
      errors: [error.message || error],
    });
  }
}


/**
   * @openapi
   * /api/session/{id}:
   *   get:
   *     summary: "Get a session by ID"
   *     description: "Retrieves a single session record with joined information."
   *     tags: [Sessions]
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         description: "Session ID"
   *         schema:
   *           type: integer
   *           example: 1
   *     responses:
   *       '200':
   *         description: "Session details"
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/SessionResponse"
   *       '404':
   *         $ref: "#/components/responses/NotFound"
   *       '500':
   *         $ref: "#/components/responses/Error"
   */
  static async getSessionById(req, res) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid session ID" });
      }

      const session = await SessionModel.getById(id);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }

      const toISO = (mysqlDatetime) =>
        mysqlDatetime ? mysqlDatetime.replace(" ", "T") + "Z" : null;

      const response = {
        id: session.id,
        activityId: session.activityId,
        trainerId: session.trainerId,
        locationId: session.locationId,
        startTime: toISO(session.startTime),
        endTime: toISO(session.endTime),
        maxCapacity: session.maxCapacity,
        deleted: Boolean(session.deleted),
        activityName: session.activity.name,
        trainerFirstName: session.trainer.firstName,
        trainerLastName: session.trainer.lastName,
        center: session.location.center,
        room: session.location.room
      };

      return res.status(200).json(response);
    } catch (err) {
      return res.status(500).json({
        message: "Failed to fetch session",
        errors: [err.message]
      });
    }
  }

    /**
     * @openapi
     * /api/session/{id}:
     *   patch:
     *     summary: "Update a session"
     *     description: "Updates session details such as start time, trainer, or capacity."
     *     tags: [Sessions]
     *     security:
     *       - ApiKey: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         description: "Session ID"
     *         schema:
     *           type: integer
     *           example: 1
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: "#/components/schemas/SessionUpdate"
     *     responses:
     *       '200':
     *         $ref: "#/components/responses/Updated"
     *       '404':
     *         $ref: "#/components/responses/NotFound"
     *       '500':
     *         $ref: "#/components/responses/Error"
     */
    static async updateSession(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid session ID" });

    const { activityId, trainerId, locationId, startTime, endTime, maxCapacity, deleted } = req.body;

    const toMySQLDatetime = (isoString) =>
      new Date(isoString).toISOString().slice(0, 19).replace("T", " ");

    // Build session object for SessionModel.update
    const session = {
      id,
      activityId,
      trainerId,
      locationId,
      startTime: toMySQLDatetime(startTime),
      endTime: toMySQLDatetime(endTime),
      maxCapacity: Number(maxCapacity),
      deleted: Boolean(deleted),
    };

    const result = await SessionModel.update(session);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Session not found" });
    }

    res.status(200).json({
      message: "Session updated",
      id: id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Failed to update session",
      errors: [err.message],
    });
  }
}


    /**
     * @openapi
     * /api/session/{id}:
     *   delete:
     *     summary: "Delete a session"
     *     description: "Deletes a session permanently by ID."
     *     tags: [Sessions]
     *     security:
     *       - ApiKey: []
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         description: "Session ID"
     *         schema:
     *           type: integer
     *           example: 1
     *     responses:
     *       '200':
     *         $ref: "#/components/responses/Deleted"
     *       '404':
     *         $ref: "#/components/responses/NotFound"
     *       '500':
     *         $ref: "#/components/responses/Error"
     */
    static async deleteSession(req, res) {
        try {
            const result = await SessionModel.delete(req.params.id);
            if (result.affectedRows === 1) {
                res.status(200).json({ message: "Session deleted" });
            } else {
                res.status(404).json({ message: "Session not found - delete failed" });
            }
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: "Failed to delete session", errors: [error.message || error] });
        }
    }
}
