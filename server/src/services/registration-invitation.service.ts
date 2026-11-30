
import { randomBytes, createHash } from "node:crypto";

import { supabaseAdmin } from "../lib/supabaseAdmin.js";

// =====================================================
// TYPES
// =====================================================

export interface CreateRegistrationInvitationInput {
  applicationId: string;
  email: string;
  createdBy: string;
}

export interface RegistrationInvitationToken {
  token: string;
  tokenHash: string;
  expiresAt: string;
}

export interface ReservedRegistrationInvitation {
  reserved: boolean;
  invitationId: string | null;
  message?: string;
}

export interface ProcessingRegistrationInvitation {
  id: string;
  email: string;
  status: "processing";
  created_at: string;
}

// =====================================================
// CONSTANTS
// =====================================================

const INVITATION_VALIDITY_DAYS = 7;

// =====================================================
// TOKEN HELPERS
// =====================================================

function generateInvitationToken(): string {
  return randomBytes(32).toString("hex");
}

function hashInvitationToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function getExpirationDate(): string {
  const expiresAt = new Date();

  expiresAt.setDate(
    expiresAt.getDate() + INVITATION_VALIDITY_DAYS
  );

  return expiresAt.toISOString();
}

// =====================================================
// CREATE INVITATION RECORD
// =====================================================

export async function createRegistrationInvitation(
  input: CreateRegistrationInvitationInput
) {
  const token = generateInvitationToken();
  const tokenHash = hashInvitationToken(token);
  const expiresAt = getExpirationDate();

  const normalizedEmail = input.email
    .trim()
    .toLowerCase();

  const { data, error } = await supabaseAdmin
    .from("registration_invitations")
    .insert({
      application_id: input.applicationId,
      email: normalizedEmail,
      token_hash: tokenHash,
      status: "pending_delivery",
      created_by: input.createdBy,
      expires_at: expiresAt,
    })
    .select(
      "id, application_id, email, status, created_at, expires_at"
    )
    .single();

  if (error) {
    console.error(
      "Create registration invitation error:",
      error
    );

    throw error;
  }

  if (!data) {
    throw new Error(
      "Registration invitation was not created"
    );
  }

  return {
    invitation: data,
    token,
  };
}

// =====================================================
// VALIDATE INVITATION TOKEN
// =====================================================

export async function validateRegistrationInvitation(
  token: string,
  email: string
) {
  const normalizedToken = token.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedToken || !normalizedEmail) {
    return {
      valid: false as const,
      message: "رمز الدعوة والبريد الإلكتروني مطلوبان.",
    };
  }

  const tokenHash = hashInvitationToken(normalizedToken);

  const { data, error } = await supabaseAdmin
    .from("registration_invitations")
    .select(
      "id, application_id, email, status, expires_at"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error) {
    console.error(
      "Validate registration invitation error:",
      error
    );

    throw error;
  }

  if (!data) {
    return {
      valid: false as const,
      message: "رمز الدعوة غير صحيح.",
    };
  }

  if (data.status !== "active") {
    return {
      valid: false as const,
      message: "هذه الدعوة غير صالحة أو سبق استخدامها.",
    };
  }

  if (
    new Date(data.expires_at).getTime() <= Date.now()
  ) {
    return {
      valid: false as const,
      message: "انتهت صلاحية الدعوة.",
    };
  }

  if (data.email !== normalizedEmail) {
    return {
      valid: false as const,
      message: "البريد الإلكتروني لا يطابق البريد المخصص للدعوة.",
    };
  }

  return {
    valid: true as const,
    invitation: data,
  };
}

// =====================================================
// GET PROCESSING INVITATION
// =====================================================

export async function getProcessingRegistrationInvitation(
  token: string,
  email: string
): Promise<ProcessingRegistrationInvitation | null> {
  const normalizedToken = token.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedToken || !normalizedEmail) {
    return null;
  }

  const tokenHash = hashInvitationToken(normalizedToken);

  const { data, error } = await supabaseAdmin
    .from("registration_invitations")
    .select("id, email, status, created_at")
    .eq("token_hash", tokenHash)
    .eq("email", normalizedEmail)
    .eq("status", "processing")
    .maybeSingle();

  if (error) {
    console.error(
      "Get processing registration invitation error:",
      error
    );

    throw new Error(
      "تعذر التحقق من حالة دعوة التسجيل."
    );
  }

  if (!data) {
    return null;
  }

  return data as ProcessingRegistrationInvitation;
}

// =====================================================
// RESERVE INVITATION ATOMICALLY
// =====================================================

export async function reserveRegistrationInvitation(
  token: string,
  email: string
): Promise<ReservedRegistrationInvitation> {
  const normalizedToken = token.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedToken || !normalizedEmail) {
    return {
      reserved: false,
      invitationId: null,
      message: "رمز الدعوة والبريد الإلكتروني مطلوبان.",
    };
  }

  const tokenHash = hashInvitationToken(normalizedToken);

  const { data, error } = await supabaseAdmin.rpc(
    "reserve_registration_invitation",
    {
      p_token_hash: tokenHash,
      p_email: normalizedEmail,
    }
  );

  if (error) {
    console.error(
      "Reserve registration invitation error:",
      error
    );

    throw new Error(
      "تعذر التحقق من الدعوة وحجزها."
    );
  }

  if (!data) {
    return {
      reserved: false,
      invitationId: null,
      message: "الدعوة غير صالحة أو منتهية أو سبق استخدامها.",
    };
  }

  return {
    reserved: true,
    invitationId: data as string,
  };
}

// =====================================================
// COMPLETE INVITATION CONSUMPTION
// =====================================================

export async function completeRegistrationInvitation(
  invitationId: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc(
    "complete_registration_invitation",
    {
      p_invitation_id: invitationId,
    }
  );

  if (error) {
    console.error(
      "Complete registration invitation error:",
      error
    );

    throw new Error(
      "تعذر تأكيد استهلاك دعوة التسجيل."
    );
  }

  return data === true;
}

// =====================================================
// RELEASE INVITATION AFTER ACCOUNT CREATION FAILURE
// =====================================================

export async function releaseRegistrationInvitation(
  invitationId: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc(
    "release_registration_invitation",
    {
      p_invitation_id: invitationId,
    }
  );

  if (error) {
    console.error(
      "Release registration invitation error:",
      error
    );

    throw new Error(
      "تعذر تحرير دعوة التسجيل."
    );
  }

  return data === true;
}
