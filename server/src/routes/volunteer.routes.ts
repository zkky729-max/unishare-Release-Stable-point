import express from "express";
import { rateLimit } from "express-rate-limit";

import {
  submitVolunteerApplication,
} from "../controllers/volunteer.controller.js";

const router = express.Router();

const volunteerSubmissionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "تم تجاوز عدد المحاولات المسموح بها. يرجى المحاولة لاحقاً.",
  },
});

router.post(
  "/",
  volunteerSubmissionLimiter,
  submitVolunteerApplication
);

export default router;
