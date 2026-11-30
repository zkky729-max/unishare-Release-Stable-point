
import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  UserRound,
  Mail,
  LockKeyhole,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";

// =====================================================
// API CONFIGURATION
// =====================================================

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

// =====================================================
// COMPONENT
// =====================================================

export default function RegisterForm() {
  // Capture invitation details before cleaning the URL.
  const [invitationToken] = useState(() => {
    return (
      new URLSearchParams(window.location.search)
        .get("invitation")
        ?.trim() || ""
    );
  });

  const [invitationEmail] = useState(() => {
    return (
      new URLSearchParams(window.location.search)
        .get("email")
        ?.trim()
        .toLowerCase() || ""
    );
  });

  // Remove invitation data from the browser address bar.
  useEffect(() => {
    const currentUrl = new URL(window.location.href);

    if (
      !currentUrl.searchParams.has("invitation") &&
      !currentUrl.searchParams.has("email")
    ) {
      return;
    }

    currentUrl.searchParams.delete("invitation");
    currentUrl.searchParams.delete("email");

    const cleanUrl =
      currentUrl.pathname +
      currentUrl.search +
      currentUrl.hash;

    window.history.replaceState(
      window.history.state,
      "",
      cleanUrl
    );
  }, []);

  const [fullName, setFullName] = useState("");
  const [email] = useState(invitationEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");

  const hasInvitation =
    Boolean(invitationToken) &&
    Boolean(invitationEmail);

  const passwordStrength = useMemo(() => {
    let score = 0;

    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    return score;
  }, [password]);

  const strengthText = [
    "غير محددة",
    "ضعيفة",
    "متوسطة",
    "جيدة",
    "قوية",
  ];

  const strengthColor = [
    "bg-slate-300",
    "bg-red-500",
    "bg-amber-400",
    "bg-blue-500",
    "bg-emerald-500",
  ];

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white py-3.5 pr-11 pl-4 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition duration-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10";

  const iconClass =
    "pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400";

  // =====================================================
  // SUBMIT REGISTRATION
  // =====================================================

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");

    if (!hasInvitation) {
      setError(
        "لا يمكن إنشاء حساب دون دعوة صالحة. يرجى استخدام رابط الدعوة المرسل إليك."
      );
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError("يرجى إدخال الاسم الكامل.");
      return;
    }

    if (cleanEmail !== invitationEmail) {
      setError(
        "البريد الإلكتروني لا يطابق البريد المخصص للدعوة."
      );
      return;
    }

    if (password.length < 8) {
      setError(
        "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل."
      );
      return;
    }

    if (password.length > 128) {
      setError("كلمة المرور طويلة جدًا.");
      return;
    }

    if (password !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    if (!acceptTerms) {
      setError(
        "يجب الموافقة على شروط الاستخدام وسياسة الخصوصية."
      );
      return;
    }

    if (!API_BASE_URL) {
      setError(
        "عنوان خادم التسجيل غير مضبوط. يرجى التواصل مع إدارة UniShare."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/registration`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fullName: cleanName,
            email: cleanEmail,
            password,
            invitationToken,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message ||
          "تعذر إكمال التسجيل. يرجى المحاولة مرة أخرى."
        );
      }

      setRegisteredEmail(cleanEmail);
      setSuccess(true);

      setPassword("");
      setConfirmPassword("");
      setAcceptTerms(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "";

      if (
        message.toLowerCase().includes("already registered") ||
        message.toLowerCase().includes("already been registered") ||
        message.toLowerCase().includes("user already exists")
      ) {
        setError(
          "هذا البريد الإلكتروني مسجل بالفعل. يرجى التواصل مع إدارة UniShare."
        );
      } else {
        setError(
          message || "حدث خطأ أثناء إنشاء الحساب."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  // =====================================================
  // INVALID INVITATION LINK
  // =====================================================

  if (!hasInvitation) {
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-200 bg-amber-50 text-amber-600">
          <AlertCircle size={38} />
        </div>

        <h3 className="text-xl font-black text-slate-800">
          التسجيل يتطلب دعوة خاصة
        </h3>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-8 text-slate-500">
          التسجيل في UniShare متاح حاليًا لأعضاء الفريق والمتطوعين
          الذين حصلوا على دعوة رسمية.
        </p>

        <p className="mt-4 text-sm leading-7 text-slate-500">
          إذا تمت الموافقة على طلبك، يرجى فتح رابط الدعوة الذي
          وصلك عبر البريد الإلكتروني، أو التواصل مع إدارة UniShare.
        </p>
      </div>
    );
  }

  // =====================================================
  // SUCCESS SCREEN
  // =====================================================

  if (success) {
    return (
      <div className="py-5 text-center">
        <div className="relative mx-auto mb-7 flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 animate-pulse rounded-full bg-emerald-400/20 blur-xl" />

          <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-emerald-200 bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={42} />
          </div>
        </div>

        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
          <Sparkles size={14} />
          تم إنشاء الحساب
        </div>

        <h3 className="mt-4 text-2xl font-black text-slate-800">
          بقي تأكيد بريدك الإلكتروني
        </h3>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-8 text-slate-500">
          أنشأنا حسابك بنجاح وأرسلنا إليك رسالة تأكيد.
          افتح بريدك الإلكتروني واضغط على رابط التأكيد لتفعيل حسابك.
        </p>

        <div className="mt-7 flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-right">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
            <Mail size={21} />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              رسالة التأكيد مرسلة إلى
            </p>

            <p className="mt-1 break-all text-sm font-semibold text-slate-800">
              {registeredEmail}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-right">
          <p className="text-sm font-semibold text-slate-700">
            ماذا بعد؟
          </p>

          <ol className="mt-3 space-y-3 text-xs leading-6 text-slate-500">
            <li>01 — افتح صندوق الوارد في بريدك.</li>
            <li>02 — اضغط رابط تأكيد البريد الإلكتروني.</li>
            <li>03 — بعد التأكيد، يمكنك تسجيل الدخول إلى UniShare.</li>
          </ol>
        </div>
      </div>
    );
  }

  // =====================================================
  // REGISTRATION FORM
  // =====================================================

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      {/* INVITATION NOTICE */}

      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-right">
        <CheckCircle2
          size={19}
          className="mt-0.5 shrink-0 text-emerald-600"
        />

        <div>
          <p className="text-sm font-bold text-emerald-800">
            رابط دعوة خاص
          </p>

          <p className="mt-1 text-xs leading-6 text-emerald-700">
            يمكنك إنشاء حسابك باستخدام البريد الإلكتروني الذي
            خُصصت له هذه الدعوة.
          </p>
        </div>
      </div>

      {/* FULL NAME */}

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          الاسم الكامل
        </label>

        <div className="relative">
          <UserRound size={19} className={iconClass} />

          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="أدخل اسمك الكامل"
            className={inputClass}
          />
        </div>
      </div>

      {/* EMAIL */}

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          البريد الإلكتروني
        </label>

        <div className="relative">
          <Mail size={19} className={iconClass} />

          <input
            type="email"
            required
            readOnly
            autoComplete="email"
            value={email}
            className={`${inputClass} cursor-not-allowed bg-slate-50 text-slate-600`}
          />
        </div>

        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          هذا البريد مرتبط بدعوتك ولا يمكن تغييره.
        </p>
      </div>

      {/* PASSWORD */}

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          كلمة المرور
        </label>

        <div className="relative">
          <LockKeyhole size={19} className={iconClass} />

          <input
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="أنشئ كلمة مرور قوية"
            className={`${inputClass} pl-12`}
          />

          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={
              showPassword
                ? "إخفاء كلمة المرور"
                : "إظهار كلمة المرور"
            }
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-blue-600"
          >
            {showPassword ? (
              <EyeOff size={19} />
            ) : (
              <Eye size={19} />
            )}
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              قوة كلمة المرور
            </span>

            <span className="font-semibold text-slate-600">
              {password
                ? strengthText[passwordStrength]
                : "أدخل كلمة المرور"}
            </span>
          </div>

          <div className="flex gap-1.5" dir="ltr">
            {[1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  passwordStrength >= level
                    ? strengthColor[passwordStrength]
                    : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            استخدم 8 أحرف على الأقل مع أرقام وأحرف ورموز لزيادة الحماية.
          </p>
        </div>
      </div>

      {/* CONFIRM PASSWORD */}

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          تأكيد كلمة المرور
        </label>

        <div className="relative">
          <LockKeyhole size={19} className={iconClass} />

          <input
            required
            autoComplete="new-password"
            type={showConfirm ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="أعد إدخال كلمة المرور"
            className={`${inputClass} pl-12 ${
              confirmPassword && password !== confirmPassword
                ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
                : ""
            }`}
          />

          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            aria-label={
              showConfirm
                ? "إخفاء تأكيد كلمة المرور"
                : "إظهار تأكيد كلمة المرور"
            }
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-blue-600"
          >
            {showConfirm ? (
              <EyeOff size={19} />
            ) : (
              <Eye size={19} />
            )}
          </button>
        </div>

        {confirmPassword && password !== confirmPassword && (
          <p className="mt-2 flex items-center gap-2 text-xs text-red-500">
            <AlertCircle size={14} />
            كلمتا المرور غير متطابقتين.
          </p>
        )}

        {confirmPassword && password === confirmPassword && (
          <p className="mt-2 flex items-center gap-2 text-xs text-emerald-600">
            <CheckCircle2 size={14} />
            كلمتا المرور متطابقتان.
          </p>
        )}
      </div>

      {/* TERMS */}

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-blue-200 hover:bg-blue-50/50">
        <input
          type="checkbox"
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
        />

        <span className="text-xs leading-6 text-slate-600">
          أوافق على شروط الاستخدام وسياسة الخصوصية الخاصة بمنصة UniShare.
        </span>
      </label>

      {/* ERROR */}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm leading-6 text-red-600">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SUBMIT */}

      <button
        type="submit"
        disabled={loading}
        className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-xl bg-gradient-to-l from-blue-600 via-indigo-600 to-violet-600 py-4 text-sm font-black text-white shadow-lg shadow-blue-500/20 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="absolute inset-0 translate-x-full bg-gradient-to-l from-white/0 via-white/10 to-white/0 transition-transform duration-700 group-hover:translate-x-[-100%]" />

        {loading ? (
          <>
            <Loader2 size={19} className="animate-spin" />
            جاري إنشاء حسابك...
          </>
        ) : (
          <>
            <Sparkles size={18} />
            إنشاء حساب والانضمام إلى UniShare
          </>
        )}
      </button>

      <p className="text-center text-[11px] leading-6 text-slate-500">
        بانضمامك إلى UniShare، تصبح جزءاً من مجتمع جامعي يتشارك المعرفة.
      </p>
    </form>
  );
}
