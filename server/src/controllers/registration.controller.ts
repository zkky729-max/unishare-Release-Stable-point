
import type { Request, Response } from "express";

import { supabaseAdmin } from "../lib/supabaseAdmin.js";

import {
  reserveRegistrationInvitation,
  completeRegistrationInvitation,
  releaseRegistrationInvitation,
  getProcessingRegistrationInvitation,
} from "../services/registration-invitation.service.js";

import {
  sendRegistrationConfirmationEmail,
} from "../services/registration-confirmation-email.service.js";

// =====================================================
// HELPERS
// =====================================================

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isDefinitiveAuthRejection(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("status" in error)
  ) {
    return false;
  }

  const status = (error as { status?: unknown }).status;

  return (
    typeof status === "number" &&
    status >= 400 &&
    status < 500
  );
}

// =====================================================
// FIND ACCOUNT LINKED TO INVITATION
// =====================================================

async function findInvitationAccount(
  invitationId: string,
  invitationEmail: string,
  invitationCreatedAt: string
): Promise<{
  linkedAccountFound: boolean;
  emailAccountFound: boolean;
}> {
  const perPage = 1000;
  const maximumPages = 10000;

  const invitationTime = new Date(
    invitationCreatedAt
  ).getTime();

  if (!Number.isFinite(invitationTime)) {
    throw new Error(
      "Invalid invitation creation timestamp"
    );
  }

  let emailAccountFound = false;

  for (let page = 1; page <= maximumPages; page += 1) {
    const {
      data,
      error,
    } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw error;
    }

    const users = data.users ?? [];

    for (const user of users) {
      if (
        normalizeEmail(user.email ?? "") !==
        invitationEmail
      ) {
        continue;
      }

      emailAccountFound = true;

      // Only app_metadata is trusted here.
      // user_metadata can be modified by the account owner.

      const appInvitationId =
        user.app_metadata?.unishare_invitation_id;

      if (appInvitationId !== invitationId) {
        continue;
      }

      const userCreatedAt = new Date(
        user.created_at
      ).getTime();

      if (!Number.isFinite(userCreatedAt)) {
        continue;
      }

      // Allow a small clock difference between Auth and PostgreSQL.
      const clockToleranceMs = 5 * 60 * 1000;

      if (
        userCreatedAt >=
        invitationTime - clockToleranceMs
      ) {
        return {
          linkedAccountFound: true,
          emailAccountFound: true,
        };
      }
    }

    if (users.length < perPage) {
      return {
        linkedAccountFound: false,
        emailAccountFound,
      };
    }
  }

  throw new Error(
    "User pagination safety limit reached"
  );
}

// =====================================================
// RECONCILE PROCESSING INVITATION
// =====================================================

async function reconcileProcessingInvitation(
  invitation: {
    id: string;
    email: string;
    created_at: string;
  }
): Promise<
  "completed" |
  "account_exists_unlinked" |
  "account_not_found"
> {
  const result = await findInvitationAccount(
    invitation.id,
    normalizeEmail(invitation.email),
    invitation.created_at
  );

  if (result.linkedAccountFound) {
    const completed =
      await completeRegistrationInvitation(
        invitation.id
      );

    if (!completed) {
      throw new Error(
        "Could not complete reconciled invitation"
      );
    }

    return "completed";
  }

  if (result.emailAccountFound) {
    return "account_exists_unlinked";
  }

  return "account_not_found";
}

// =====================================================
// REGISTER WITH INVITATION
// =====================================================

export async function registerWithInvitation(
  req: Request,
  res: Response
) {
  let invitationId: string | null = null;
  let accountCreated = false;
  let invitationCompleted = false;
  let accountCreationAttempted = false;

  try {
    const {
      fullName,
      email,
      password,
      invitationToken,
    } = req.body ?? {};

    // 1. Validate input

    if (
      !isNonEmptyString(fullName) ||
      !isNonEmptyString(email) ||
      !isNonEmptyString(password) ||
      !isNonEmptyString(invitationToken)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "الاسم والبريد الإلكتروني وكلمة المرور ورمز الدعوة مطلوبة.",
      });
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = normalizeEmail(email);
    const normalizedToken = invitationToken.trim();

    if (
      normalizedName.length < 2 ||
      normalizedName.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "الاسم يجب أن يكون بين حرفين و100 حرف.",
      });
    }

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "البريد الإلكتروني غير صالح.",
      });
    }

    if (
      password.length < 8 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message:
          "كلمة المرور يجب أن تكون بين 8 و128 حرفاً.",
      });
    }

    if (normalizedToken.length > 256) {
      return res.status(400).json({
        success: false,
        message: "رمز الدعوة غير صالح.",
      });
    }

    // 2. Check whether this invitation is already processing

    const processingInvitation =
      await getProcessingRegistrationInvitation(
        normalizedToken,
        normalizedEmail
      );

    if (processingInvitation) {
      let reconciliation:
        | "completed"
        | "account_exists_unlinked"
        | "account_not_found";

      try {
        reconciliation =
          await reconcileProcessingInvitation(
            processingInvitation
          );
      } catch (reconciliationError) {
        console.error(
          "INVITATION RECONCILIATION ERROR:",
          reconciliationError
        );

        return res.status(503).json({
          success: false,
          accountCreationUncertain: true,
          message:
            "تعذر التحقق من حالة الحساب والدعوة. بقيت الدعوة معلّقة لحمايتها. يرجى التواصل مع إدارة UniShare.",
        });
      }

      if (reconciliation === "completed") {
        return res.status(200).json({
          success: true,
          accountCreated: true,
          invitationUsed: true,
          alreadyProcessed: true,
          message:
            "تم العثور على الحساب المرتبط بهذه الدعوة وتأكيد استخدامها. تحقق من بريدك الإلكتروني أو تواصل مع الإدارة إذا لم تصلك رسالة التأكيد.",
        });
      }

      if (
        reconciliation === "account_exists_unlinked"
      ) {
        return res.status(409).json({
          success: false,
          accountCreationUncertain: true,
          message:
            "يوجد حساب بهذا البريد، لكن تعذر إثبات ارتباطه بهذه الدعوة. بقيت الدعوة معلّقة وتحتاج إلى مراجعة الإدارة.",
        });
      }

      return res.status(503).json({
        success: false,
        accountCreationUncertain: true,
        message:
          "لم يُعثر على حساب مرتبط بالدعوة حتى الآن، لكن لا يمكن الجزم بفشل المحاولة السابقة. بقيت الدعوة معلّقة لحمايتها، ويرجى التواصل مع إدارة UniShare.",
      });
    }

    // 3. Reserve invitation atomically

    const reservation =
      await reserveRegistrationInvitation(
        normalizedToken,
        normalizedEmail
      );

    if (
      !reservation.reserved ||
      !reservation.invitationId
    ) {
      return res.status(400).json({
        success: false,
        message:
          reservation.message ||
          "الدعوة غير صالحة أو منتهية أو سبق استخدامها.",
      });
    }

    invitationId = reservation.invitationId;

    // 4. Create account

    accountCreationAttempted = true;

    const {
      data: generated,
      error: generateError,
    } = await supabaseAdmin.auth.admin.generateLink({
      type: "signup",
      email: normalizedEmail,
      password,
      options: {
        data: {
          full_name: normalizedName,
        },
      },
    });

    if (
      generateError ||
      !generated?.user?.id
    ) {
      console.error(
        "INVITATION REGISTRATION ACCOUNT CREATION ERROR:",
        generateError || "Supabase returned no user"
      );

      if (
        generateError &&
        isDefinitiveAuthRejection(generateError)
      ) {
        await releaseRegistrationInvitation(
          invitationId
        );

        invitationId = null;

        return res.status(400).json({
          success: false,
          message:
            "تعذر إنشاء الحساب. تحقق من البيانات أو تواصل مع إدارة UniShare.",
        });
      }

      return res.status(503).json({
        success: false,
        accountCreationUncertain: true,
        message:
          "تعذر التأكد من نتيجة إنشاء الحساب. تم تعليق الدعوة مؤقتًا لحمايتها. يرجى التواصل مع إدارة UniShare قبل إعادة المحاولة.",
      });
    }

    accountCreated = true;

    // 5. Save a server-managed marker in app_metadata

    const existingAppMetadata =
      generated.user.app_metadata &&
      typeof generated.user.app_metadata === "object"
        ? generated.user.app_metadata
        : {};

    const {
      error: metadataError,
    } = await supabaseAdmin.auth.admin.updateUserById(
      generated.user.id,
      {
        app_metadata: {
          ...existingAppMetadata,
          unishare_invitation_id: invitationId,
        },
      }
    );

    if (metadataError) {
      console.error(
        "REGISTRATION INVITATION METADATA UPDATE ERROR:",
        {
          invitationId,
          userId: generated.user.id,
          error: metadataError,
        }
      );

      return res.status(500).json({
        success: false,
        accountCreated: true,
        invitationUsed: false,
        message:
          "تم إنشاء الحساب، لكن تعذر ربطه بالدعوة بصورة مؤكدة. بقيت الدعوة معلّقة لحمايتها. يرجى التواصل مع إدارة UniShare.",
      });
    }

    // 6. Get confirmation link

    const actionLink =
      generated.properties?.action_link;

    if (!actionLink) {
      console.error(
        "REGISTRATION CONFIRMATION LINK MISSING",
        {
          invitationId,
          userId: generated.user.id,
        }
      );

      return res.status(500).json({
        success: false,
        accountCreated: true,
        message:
          "تم إنشاء الحساب، لكن تعذر تجهيز رابط تأكيد البريد. يرجى التواصل مع إدارة UniShare.",
      });
    }

    // 7. Consume invitation

    const completed =
      await completeRegistrationInvitation(
        invitationId
      );

    if (!completed) {
      console.error(
        "REGISTRATION INVITATION COMPLETION FAILED",
        {
          invitationId,
          userId: generated.user.id,
        }
      );

      return res.status(500).json({
        success: false,
        accountCreated: true,
        message:
          "تم إنشاء الحساب، لكن تعذر تأكيد استخدام الدعوة. يرجى التواصل مع إدارة UniShare.",
      });
    }

    invitationCompleted = true;

    // 8. Send confirmation email

    try {
      await sendRegistrationConfirmationEmail({
        fullName: normalizedName,
        email: normalizedEmail,
        actionLink,
      });
    } catch (emailError) {
      console.error(
        "REGISTRATION CONFIRMATION DELIVERY ERROR:",
        emailError
      );

      return res.status(502).json({
        success: false,
        accountCreated: true,
        invitationUsed: true,
        message:
          "تم إنشاء الحساب واستخدام الدعوة، لكن تعذر إرسال رسالة تأكيد البريد. يرجى التواصل مع إدارة UniShare لإعادة إرسالها.",
      });
    }

    // 9. Success

    return res.status(201).json({
      success: true,
      accountCreated: true,
      invitationUsed: true,
      message:
        "تم إنشاء حسابك بنجاح. تحقق من بريدك الإلكتروني لتأكيد الحساب قبل تسجيل الدخول.",
    });
  } catch (error) {
    console.error(
      "INVITATION REGISTRATION EXCEPTION:",
      error
    );

    // Release only if account creation was never attempted.

    if (
      invitationId &&
      !accountCreationAttempted &&
      !accountCreated &&
      !invitationCompleted
    ) {
      try {
        await releaseRegistrationInvitation(
          invitationId
        );
      } catch (releaseError) {
        console.error(
          "REGISTRATION INVITATION RELEASE FAILED:",
          releaseError
        );
      }
    }

    return res.status(500).json({
      success: false,
      accountCreated,
      accountCreationUncertain:
        accountCreationAttempted && !accountCreated,
      message: accountCreated
        ? "تم إنشاء الحساب، لكن تعذر إكمال عملية التسجيل. يرجى التواصل مع إدارة UniShare."
        : accountCreationAttempted
          ? "تعذر التأكد من نتيجة إنشاء الحساب. تم تعليق الدعوة مؤقتًا لحمايتها. يرجى التواصل مع إدارة UniShare قبل إعادة المحاولة."
          : "حدث خطأ أثناء التسجيل. يرجى المحاولة مرة أخرى.",
    });
  }
}
