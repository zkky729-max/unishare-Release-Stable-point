
import { Resend } from "resend";

// =====================================================
// TYPES
// =====================================================

interface SendRegistrationInvitationEmailInput {
  fullName: string;
  email: string;
  token: string;
  expiresAt: string;
}

// =====================================================
// HELPERS
// =====================================================

function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}`
    );
  }

  return value;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

// =====================================================
// SEND REGISTRATION INVITATION
// =====================================================

export async function sendRegistrationInvitationEmail(
  input: SendRegistrationInvitationEmailInput
): Promise<void> {
  const apiKey = getRequiredEnv("RESEND_API_KEY");
  const fromEmail = getRequiredEnv("RESEND_FROM_EMAIL");
  const clientUrl = getRequiredEnv("CLIENT_URL");

  const normalizedClientUrl = clientUrl.replace(/\/+$/, "");

  const registrationUrl = new URL(
    "/register",
    `${normalizedClientUrl}/`
  );

  registrationUrl.searchParams.set("invitation", input.token);
  registrationUrl.searchParams.set("email", input.email);

  const safeName = escapeHtml(input.fullName);
  const safeEmail = escapeHtml(input.email);
  const safeUrl = escapeHtml(registrationUrl.toString());

  const formattedExpiration = new Intl.DateTimeFormat(
    "ar-DZ",
    {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Africa/Algiers",
    }
  ).format(new Date(input.expiresAt));

  const html = `
    <div
      dir="rtl"
      style="
        font-family: Arial, sans-serif;
        line-height: 2;
        color: #1e293b;
        max-width: 600px;
        margin: auto;
      "
    >
      <h2 style="color: #2563eb;">
        دعوة للانضمام إلى فريق UniShare
      </h2>

      <p>مرحباً ${safeName}،</p>

      <p>
        يسعدنا إبلاغك بأنه تمت الموافقة على طلب التطوع الخاص بك،
        وندعوك الآن لإنشاء حسابك والانضمام إلى مجتمع UniShare.
      </p>

      <p>
        هذه الدعوة مخصصة للبريد الإلكتروني التالي:
      </p>

      <p>
        <strong>${safeEmail}</strong>
      </p>

      <div style="margin: 28px 0; text-align: center;">
        <a
          href="${safeUrl}"
          style="
            display: inline-block;
            background: #2563eb;
            color: #ffffff;
            text-decoration: none;
            padding: 13px 28px;
            border-radius: 10px;
            font-weight: bold;
          "
        >
          إنشاء حسابي
        </a>
      </div>

      <p>
        إذا لم يعمل الزر، يمكنك نسخ الرابط التالي وفتحه في المتصفح:
      </p>

      <p style="word-break: break-all;">
        <a href="${safeUrl}">${safeUrl}</a>
      </p>

      <p>
        <strong>تنتهي صلاحية هذه الدعوة:</strong>
        ${escapeHtml(formattedExpiration)}
      </p>

      <p>
        الرمز مخصص لك وحدك، ويمكن استخدامه مرة واحدة فقط.
        لا تشارك رابط الدعوة مع أي شخص آخر.
      </p>

      <p>
        إذا لم تطلب الانضمام إلى UniShare، يمكنك تجاهل هذه الرسالة.
      </p>

      <p>
        مع التحية،
        <br />
        <strong>فريق UniShare</strong>
      </p>
    </div>
  `;

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to: input.email,
    subject: "دعوة الانضمام إلى فريق UniShare",
    html,
  });

  if (error) {
    console.error(
      "Registration invitation email error:",
      error
    );

    throw new Error(
      "تعذر إرسال دعوة التسجيل عبر البريد الإلكتروني."
    );
  }

  if (!data?.id) {
    throw new Error(
      "لم يتم تأكيد إرسال دعوة التسجيل."
    );
  }
}
