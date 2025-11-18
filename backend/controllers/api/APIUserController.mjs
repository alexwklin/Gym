import express from "express"
import bcrypt from "bcryptjs"
import { UserModel } from "../../models/UserModel.mjs"

/**
 * @openapi
 * tags:
 *   - name: Users
 *     description: Endpoints for managing user accounts and profiles
 */
export class APIUserController {
    static routes = express.Router()

    static {
 /**
 * @openapi
 * /api/users:
 *   post:
 *     summary: Register a new member account
 *     description: Public endpoint — anyone can sign up as a new member. No authentication required.
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - firstName
 *               - lastName
 *               - email
 *               - password
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: Jane
 *               lastName:
 *                 type: string
 *                 example: Doe
 *               email:
 *                 type: string
 *                 example: jane@test.com
 *               password:
 *                 type: string
 *                 example: Pass123!
 *     responses:
 *       201:
 *         description: Member registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/User"
 *       400:
 *         description: Bad request — missing fields or email already exists
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       500:
 *         $ref: "#/components/responses/Error"
 */
this.routes.post("/", this.registerMember)
  
/**
 * @openapi
 * /api/users/self:
 *   put:
 *     summary: Update the authenticated user's profile
 *     description: Updates the logged-in user's profile. If password is omitted or empty, the existing password is retained.
 *     tags: [Users]
 *     security:
 *       - ApiKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: John
 *               lastName:
 *                 type: string
 *                 example: Smith
 *               email:
 *                 type: string
 *                 example: john@test.com
 *               password:
 *                 type: string
 *                 example: NewPass123!
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/User"
 *       400:
 *         description: Bad request — invalid fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/Error"
*/

        this.routes.put("/self", this.updateOwnProfile)

/**
 * @openapi
 * /api/users/trainers:
 *   get:
 *     summary: Get all trainers
 *     description: Returns all users with the role of "trainer"
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: List of trainers
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/User"
 *       500:
 *         $ref: "#/components/responses/Error"
 */
this.routes.get("/trainers", this.getAllTrainers)

/**
 * @openapi
 * /api/users/self:
 *   get:
 *     summary: Get the authenticated user's profile
 *     tags: [Users]
 *     security:
 *       - ApiKey: []
 *     responses:
 *       200:
 *         description: Authenticated user details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/User"
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 */
this.routes.get("/self", this.getSelf)

/**
 * @openapi
 * /api/users/self/name:
 *   patch:
 *     summary: Update the authenticated user's first and last name
 *     description: Allows the logged-in user to update only their first name and/or last name.
 *     tags: [Users]
 *     security:
 *       - ApiKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: John
 *               lastName:
 *                 type: string
 *                 example: Smith
 *     responses:
 *       200:
 *         description: Name updated successfully
 *       400:
 *         description: No valid fields provided
 *       401:
 *         $ref: "#/components/responses/Unauthorized"
 *       500:
 *         $ref: "#/components/responses/Error"
 */
this.routes.patch("/self/name", this.patchUserName)

    }

    /**
     * Register a new user 
     */
    static async registerMember(req, res) {
    try {
        const { firstName, lastName, email, password } = req.body

        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({ message: "Missing required fields" })
        }

        // Check if email already exists (safe version)
        let existing = null
        try {
            existing = await UserModel.getByEmail(email)
        } catch (err) {
            // Ignore "User not found" — it's expected when registering a new email
        }

        if (existing) {
            return res.status(400).json({ message: "Email already registered" })
        }

        // Always register as "member"
        const hashed = bcrypt.hashSync(password)
        const user = new UserModel(null, firstName, lastName, email, hashed, "member")

        const result = await UserModel.create(user)
        user.id = result.insertId

        res.status(201).json(user)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error creating user", errors: [error?.message || String(error)] })
    }
}


    /**
     * Update the logged-in user's profile (retain password if blank)
     */
   static async updateOwnProfile(req, res) {
    try {
        const authUser = req.authenticatedUser
        if (!authUser) return res.status(401).json({ message: "Not authenticated" })

        const { firstName, lastName, email, password } = req.body
        const existing = await UserModel.getById(authUser.id)

        // Keep current hashed password unless a new one is provided
        let updatedPassword = existing.password
        if (password && password.trim() !== "") {
            updatedPassword = bcrypt.hashSync(password)
        }

        // ✅ Keep the same authentication key so user stays logged in
        const updatedUser = new UserModel(
            existing.id,
            firstName || existing.firstName,
            lastName || existing.lastName,
            email || existing.email,
            updatedPassword,
            existing.role,
            existing.authenticationKey   // ← keep same key
        )

        await UserModel.update(updatedUser)

        // Return updated info (but don’t send password hash)
        const responseUser = {
            id: updatedUser.id,
            firstName: updatedUser.firstName,
            lastName: updatedUser.lastName,
            email: updatedUser.email,
            role: updatedUser.role,
            authenticationKey: updatedUser.authenticationKey
        }

        res.status(200).json(responseUser)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error updating profile", errors: [error.message] })
    }
}

static async getAllTrainers(req, res) {
    try {
        const trainers = await UserModel.getAllTrainers()
        res.status(200).json(trainers)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error fetching trainers", errors: [error.message] })
    }
}

static async getSelf(req, res) {
  try {
    const user = req.authenticatedUser
    if (!user) return res.status(401).json({ message: "Not authenticated" })

    // Return user info (exclude password)
    res.status(200).json({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      authenticationKey: user.authenticationKey
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Error fetching user", errors: [error.message] })
  }
  
}

static async patchUserName(req, res) {
    console.log("PATCH /self/name hit")   // add this temporarily

    const authUser = req.authenticatedUser
    if (!authUser) return res.status(401).json({ message: "Not authenticated" })

    const { firstName, lastName } = req.body

    if (firstName === undefined && lastName === undefined) {
        return res.status(400).json({ message: "No fields provided to update" })
    }

    const existing = await UserModel.getById(authUser.id)

    const updatedUser = new UserModel(
        existing.id,
        firstName ?? existing.firstName,
        lastName ?? existing.lastName,
        existing.email,
        existing.password,
        existing.role,
        existing.authenticationKey
    )

    await UserModel.update(updatedUser)

    res.status(200).json({
        id: updatedUser.id,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        email: updatedUser.email,
        role: updatedUser.role,
        authenticationKey: updatedUser.authenticationKey
    })
}


}
