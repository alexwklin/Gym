import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import session from "express-session";

import { UserController } from "./controllers/UserController.mjs";
import { SessionController } from "./controllers/SessionController.mjs";
import { BookingController } from "./controllers/BookingController.mjs";
import { AuthenticationController } from "./controllers/AuthenticationController.mjs";
import { PostController } from "./controllers/PostController.mjs";
import { AdminUserController } from "./controllers/AdminUserController.mjs";
import { AdminLocationController } from "./controllers/AdminLocationController.mjs";
import { AdminActivityController } from "./controllers/AdminActivityController.mjs";
import { AdminSessionController } from "./controllers/AdminSessionController.mjs";
import { AdminBookingController } from "./controllers/AdminBookingController.mjs";
import { TrainerSessionController } from "./controllers/TrainerSessionController.mjs";
import { APIController } from "./controllers/api/APIController.mjs";

// Fix __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create express app and define port
const app = express();
const port = 8080;

// Enable CORS for all REST endpoints with a fixed origin
app.use(cors({
  origin: "http://localhost:5173", // only allow this React dev server
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "x-auth-key"],
  methods: ["GET", "POST", "PUT", "DELETE"],
}));

// Enable preflight requests for ALL routes
app.options("*", cors());


// Configure express-session
app.use(
  session({
    secret: "secret phrase",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false },
  })
);

// ---GLOBAL MIDDLEWARE: Make user & showBack available to all EJS views ---
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;       // For nav and other templates
  res.locals.showBack = false;                      // Default to false unless explicitly set
  next();
});

// Set EJS as the view engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware for parsing request body
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Authentication middleware
app.use(AuthenticationController.middleware);

// Register routes
app.use("/authenticate", AuthenticationController.routes);
app.use("/users", UserController.routes);
app.use("/sessions", SessionController.routes);
app.use("/bookings", BookingController.routes);
app.use("/posts", PostController.routes);
app.use("/admin/users", AdminUserController.routes);
app.use("/admin/locations", AdminLocationController.routes);
app.use("/admin/activities", AdminActivityController.routes);
app.use("/admin/sessions", AdminSessionController.routes);
app.use("/admin/bookings", AdminBookingController.routes);
app.use("/trainer/sessions", TrainerSessionController.routes);
app.use("/api", APIController.routes)



// Root route → home page
app.get("/", (req, res) => {
  res.render("home_login");
});

// Serve static files from "public" folder
app.use(express.static(path.join(__dirname, "public")));
app.use(express.static(path.join(__dirname, "dist")));

// Start the server
app.listen(port, () => {
  console.log(`High Street Gym is running on http://localhost:${port}`);
});
