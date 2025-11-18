import express from "express"
import swaggerJSDoc from "swagger-jsdoc"
import swaggerUI from "swagger-ui-express"
import * as ApiValidator from "express-openapi-validator"
import { APISessionController } from "./APISessionController.mjs"
import { APIActivityController } from "./APIActivityController.mjs";
import { APIUserController } from "./APIUserController.mjs"
import { APIBookingController } from "./APIBookingController.mjs"
import { APIPostController } from "./APIPostController.mjs"
import { APIAuthenticationController } from "./APIAuthenticationController.mjs"

const options = {
    definition: {
        openapi: "3.0.0",
        info: {
            version: "1.0.0",
            title: "High St Gym API",
            description: "JSON REST API for interacting with the High St Gym backend",
        },
        components: {
            securitySchemes: {
                ApiKey: {
                    type: "apiKey",
                    in: "header",
                    name: "x-auth-key",
                },
            }
        },
    },
    apis: ["./controllers/api/**/*.{js,mjs,yaml}", "./components.yaml"],
}

const specification = swaggerJSDoc(options)

export class APIController {
    static routes = express.Router()

    static {

        /**
         * @openapi
         * /api/docs:
         *   get:
         *     summary: "View automatically generated API documentation"
         *     tags: [Documentation]
         *     responses:
         *       '200':
         *         description: 'Swagger documentation page'
         */
        this.routes.use("/docs", swaggerUI.serve, swaggerUI.setup(specification))
        
        // --- 1️⃣ API Authentication ---
        this.routes.use(APIAuthenticationController.middleware)
        this.routes.use(APIAuthenticationController.routes)

        // --- 2️⃣ API Controllers ---
        this.routes.use("/session", APISessionController.routes)
        this.routes.use("/users", APIUserController.routes)
        this.routes.use("/booking", APIBookingController.routes)
        this.routes.use("/posts", APIPostController.routes)
        this.routes.use("/activity", APIActivityController.routes);

        // --- 3️⃣ OpenAPI Validator (after routes!) ---
        this.routes.use(ApiValidator.middleware({
            apiSpec: specification,
            validateRequests: true,
            validateResponses: true,
        }))

        // --- 4️⃣ OpenAPI Error Handler ---
        this.routes.use((err, req, res, next) => {
            res.status(err.status || 500).json({
                status: err.status,
                message: err.message,
                errors: err.errors,
            })
        })

        /**
         * @openapi
         * /api/docs:
         *   get:
         *     summary: "View automatically generated API documentation"
         *     tags: [Documentation]
         *     responses:
         *       '200':
         *         description: 'Swagger documentation page'
         */
        this.routes.use("/docs", swaggerUI.serve, swaggerUI.setup(specification))
    }
}
