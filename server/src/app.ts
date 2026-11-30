
import express from "express";
import cors from "cors";

import adminRoutes from "./routes/admin.routes.js";
import messagesRoutes from "./routes/messages.routes.js";
import friendsRoutes from "./routes/friends.routes.js";
import groupChatsRoutes from "./routes/groupChats.routes.js";
import volunteerRoutes from "./routes/volunteer.routes.js";
import registrationRoutes from "./routes/registration.routes.js";

const app = express();

const allowedOrigins = [
  "https://joinunishare.com",
  "https://www.joinunishare.com",
  "https://unishare-v1-release-client-v2.vercel.app",
  "http://localhost:5173",
];

app.use(
  cors({
    origin: allowedOrigins,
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
