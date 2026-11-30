
import type { Response } from "express";

import type {
  AuthenticatedRequest,
} from "../middleware/auth.middleware.js";

import { supabaseAdmin } from "../lib/supabaseAdmin.js";

import {
  createRegistrationInvitation,
} from "../services/registration-invitation.service.js";

import {
  sendRegistrationInvitationEmail,
} from "../services/registration-invitation-email.service.js";

// =====================================================
// CONSTANTS
// =====================================================

const ALLOWED_STATUSES = [
  "pending",
  "reviewing",
  "accepted",
  "rejected",
] as const;

type VolunteerApplicationStatus =
  (typeof ALLOWED_STATUSES)[number];

// =====================================================
// HELPERS
// =====================================================

function isNonEmptyString(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function isValidStatus(
  value: unknown
): value is VolunteerApplicationStatus {
  return (
    typeof value === "string" &&
    ALLOWED_STATUSES.includes(
      value as VolunteerApplicationStatus
    )
  );
}

// =====================================================
// GET VOLUNTEER APPLICATIONS
// =====================================================

export async function getVolunteerApplications(
  req: AuthenticatedRequest,
  res: Response
) {
  try {
    const status = req.query.status;

    let query = supabaseAdmin
      .from("volunteer_applications")
      .select("*")
      .order("created_at", {
        ascending: false,
      });

    if (status !== undefined && status !== "all") {
      if (!isValidStatus(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid application status.",
        });
      }

      query = query.eq("status", status);
    }

    const { data, error } = await query;

    if (error) {
      console.error(
        "GET VOLUNTEER APPLICATIONS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to get volunteer applications.",
      });
    }

    return res.status(200).json({
      success: true,
      data: data ?? [],
    });
  } catch (error) {
    console.error(
      "GET VOLUNTEER APPLICATIONS EXCEPTION:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to get volunteer applications.",
    });
  }
}

// =====================================================
// UPDATE VOLUNTEER APPLICATION STATUS
// =====================================================

export async function updateVolunteerApplicationStatus(
  req: AuthenticatedRequest,
  res: Response
) {
  try {
    const { applicationId } = req.params;
    const { status } = req.body ?? {};

    if (!isNonEmptyString(applicationId)) {
      return res.status(400).json({
        success: false,
        message: "Application ID is required.",
      });
    }

    if (!isValidStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application status.",
      });
    }

    const { data, error } = await supabaseAdmin
      .from("volunteer_applications")
      .update({ status })
      .eq("id", applicationId.trim())
      .select("*")
      .maybeSingle();

    if (error) {
      console.error(
        "UPDATE VOLUNTEER APPLICATION STATUS ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to update application status.",
      });
    }

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Volunteer application not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Application status updated successfully.",
      data,
    });
  } catch (error) {
    console.error(
      "UPDATE VOLUNTEER APPLICATION STATUS EXCEPTION:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update application status.",
    });
  }
}

// =====================================================
// ISSUE REGISTRATION INVITATION
// =====================================================

export async function issueVolunteerInvitation(
  req: AuthenticatedRequest,
  res: Response
) {
  let invitationId: string | null = null;

  try {
    const { applicationId } = req.params;

    if (!isNonEmptyString(applicationId)) {
      return res.status(400).json({
        success: false,
        message: "Application ID is required.",
      });
    }

    const adminId = req.user?.id;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: "Administrator authentication is required.",
      });
    }

    // 1. Retrieve application from database

    const {
      data: application,
      error: applicationError,
    } = await supabaseAdmin
      .from("volunteer_applications")
      .select("id, full_name, email, status")
      .eq("id", applicationId.trim())
      .maybeSingle();

    if (applicationError) {
      console.error(
        "GET APPLICATION FOR INVITATION ERROR:",
        applicationError
      );

      return res.status(500).json({
        success: false,
        message: "Failed to retrieve volunteer application.",
      });
    }

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Volunteer application not found.",
      });
    }

    // 2. Only accepted applications are eligible

    if (application.status !== "accepted") {
      return res.status(400).json({
        success: false,
        message:
          "Only accepted volunteer applications can receive invitations.",
      });
    }

    const normalizedEmail = application.email
      .trim()
      .toLowerCase();

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "The application has no valid email address.",
      });
    }

    // 3. Check existing invitations

    const {
      data: currentInvitations,
      error: currentInvitationsError,
    } = await supabaseAdmin
      .from("registration_invitations")
      .select("id, status, expires_at")
      .eq("application_id", application.id)
      .in("status", ["pending_delivery", "active"]);

    if (currentInvitationsError) {
      console.error(
        "CHECK CURRENT INVITATIONS ERROR:",
        currentInvitationsError
      );

      return res.status(500).json({
        success: false,
        message: "Failed to check previous invitations.",
      });
    }

    const now = Date.now();

    for (const previous of currentInvitations ?? []) {
      if (previous.status === "pending_delivery") {
        return res.status(409).json({
          success: false,
          message:
            "An invitation is awaiting delivery recovery. Resolve it before issuing another invitation.",
        });
      }

      const expiresAt = new Date(
        previous.expires_at
      ).getTime();

      if (expiresAt > now) {
        return res.status(409).json({
          success: false,
          message:
            "An active invitation already exists. Revoke it before issuing another one.",
        });
      }

      // Expire the previous invitation

      const { error: expireError } =
        await supabaseAdmin
          .from("registration_invitations")
          .update({
            status: "expired",
          })
          .eq("id", previous.id)
          .eq("status", "active");

      if (expireError) {
        console.error(
          "EXPIRE PREVIOUS INVITATION ERROR:",
          expireError
        );

        return res.status(500).json({
          success: false,
          message:
            "Failed to expire the previous invitation.",
        });
      }
    }

    // 4. Create new invitation

    const result = await createRegistrationInvitation({
      applicationId: application.id,
      email: normalizedEmail,
      createdBy: adminId,
    });

    invitationId = result.invitation.id;

    // 5. Send invitation email

    try {
      await sendRegistrationInvitationEmail({
        fullName: application.full_name,
        email: normalizedEmail,
        token: result.token,
        expiresAt: result.invitation.expires_at,
      });
    } catch (emailError) {
      console.error(
        "SEND REGISTRATION INVITATION EMAIL ERROR:",
        emailError
      );

      const { error: revokeError } =
        await supabaseAdmin
          .from("registration_invitations")
          .update({
            status: "revoked",
            revoked_at: new Date().toISOString(),
          })
          .eq("id", invitationId)
          .eq("status", "pending_delivery");

      if (revokeError) {
        console.error(
          "REVOKE FAILED DELIVERY INVITATION ERROR:",
          revokeError
        );
      }

      return res.status(502).json({
        success: false,
        message:
          "The invitation could not be sent. You can try issuing a new invitation.",
      });
    }

    // 6. Activate invitation after email provider acceptance

    const {
      data: activatedInvitation,
      error: activationError,
    } = await supabaseAdmin
      .from("registration_invitations")
      .update({
        status: "active",
      })
      .eq("id", invitationId)
      .eq("status", "pending_delivery")
      .select("id, status, expires_at")
      .single();

    if (activationError || !activatedInvitation) {
      console.error(
        "ACTIVATE REGISTRATION INVITATION ERROR:",
        activationError
      );

      const { error: revokeError } =
        await supabaseAdmin
          .from("registration_invitations")
          .update({
            status: "revoked",
            revoked_at: new Date().toISOString(),
          })
          .eq("id", invitationId)
          .eq("status", "pending_delivery");

      if (revokeError) {
        console.error(
          "REVOKE UNACTIVATED INVITATION ERROR:",
          revokeError
        );
      }

      return res.status(500).json({
        success: false,
        message:
          "The email provider accepted the email, but the invitation could not be activated. Verify its status before retrying.",
      });
    }

    // 7. Success

    return res.status(201).json({
      success: true,
      message: "Registration invitation sent successfully.",
      data: {
        invitationId: activatedInvitation.id,
        email: normalizedEmail,
        status: activatedInvitation.status,
        expiresAt: activatedInvitation.expires_at,
      },
    });
  } catch (error) {
    console.error(
      "ISSUE VOLUNTEER INVITATION EXCEPTION:",
      error
    );

    // Best-effort cleanup

    if (invitationId) {
      const { error: cleanupError } =
        await supabaseAdmin
          .from("registration_invitations")
          .update({
            status: "revoked",
            revoked_at: new Date().toISOString(),
          })
          .eq("id", invitationId)
          .eq("status", "pending_delivery");

      if (cleanupError) {
        console.error(
          "INVITATION CLEANUP ERROR:",
          cleanupError
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: "Failed to issue registration invitation.",
    });
  }
}
