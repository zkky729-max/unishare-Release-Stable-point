
import express from "express";

import {
  registerWithInvitation,
} from "../controllers/registration.controller.js";

const router = express.Router();

// =====================================================
// REGISTER WITH INVITATION
// =====================================================

router.post(
  "/",
  registerWithInvitation
);

export default router;
