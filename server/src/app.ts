
import express from "express";
import cors from "cors";

import adminRoutes from "./routes/admin.routes.js";
import messagesRoutes from "./routes/messages.routes.js";
import friendsRoutes from "./routes/friends.routes.js";
import groupChatsRoutes from "./routes/groupChats.routes.js";
import volunteerRoutes from "./routes/volunteer.routes.js";
import registrationRoutes from "./routes/registration.routes.js";

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

if (process.env.NODE_ENV === "development") {
  allowedOrigins.add("http://localhost:5173");
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin is not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  })
);

app.use(express.json());

app.use("/api/admin", adminRoutes);

app.use("/api/messages", messagesRoutes);

app.use("/api/friends", friendsRoutes);

app.use("/api/group-chats", groupChatsRoutes);

// =====================================================
// VOLUNTEER APPLICATIONS
// =====================================================

app.use("/api/volunteer", volunteerRoutes);

// =====================================================
// INVITATION REGISTRATION
// =====================================================

app.use("/api/registration", registrationRoutes);

export default app;
