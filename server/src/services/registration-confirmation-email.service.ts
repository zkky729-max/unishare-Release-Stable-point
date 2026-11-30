
import { Resend } from "resend";

// =====================================================
// TYPES
// =====================================================

interface SendRegistrationConfirmationEmailInput {
  fullName: string;
  email: string;
  actionLink: string;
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
// SEND REGISTRATION CONFIRMATION EMAIL
// =====================================================

export async function sendRegistrationConfirmationEmail(
  input: SendRegistrationConfirmationEmailInput
): Promise<void> {
  const apiKey = getRequiredEnv("RESEND_API_KEY");
  const fromEmail = getRequiredEnv("RESEND_FROM_EMAIL");

  const safeName = escapeHtml(input.fullName);
  const safeEmail = escapeHtml(input.email);
  const safeActionLink = escapeHtml(input.actionLink);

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
        تأكيد البريد الإلكتروني - UniShare
      </h2>

      <p>مرحباً ${safeName}،</p>

      <p>
        تم إنشاء حسابك في UniShare بنجاح.
        بقيت خطوة واحدة لتفعيل حسابك.
      </p>

      <p>
        يرجى تأكيد أن هذا البريد الإلكتروني يخصك:
      </p>

      <p><strong>${safeEmail}</strong></p>

      <div style="margin: 28px 0; text-align: center;">
        <a
          href="${safeActionLink}"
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
          تأكيد البريد الإلكتروني
        </a>
      </div>

      <p>
        إذا لم يعمل الزر، يمكنك نسخ الرابط التالي وفتحه في المتصفح:
      </p>

      <p style="word-break: break-all;">
        <a href="${safeActionLink}">${safeActionLink}</a>
      </p>

      <p>
        إذا لم تطلب إنشاء حساب في UniShare، يمكنك تجاهل هذه الرسالة.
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
    subject: "تأكيد بريدك الإلكتروني - UniShare",
    html,
  });

  if (error) {
    console.error(
      "Registration confirmation email error:",
      error
    );

    throw new Error(
      "تعذر إرسال رسالة تأكيد البريد الإلكتروني."
    );
  }

  if (!data?.id) {
    throw new Error(
      "لم يتم تأكيد إرسال رسالة تأكيد البريد الإلكتروني."
    );
  }
}
