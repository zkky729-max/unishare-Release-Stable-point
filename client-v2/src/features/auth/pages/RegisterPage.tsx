
import { Link } from "react-router-dom";

import AuthLayout from "../components/AuthLayout";
import RegisterForm from "../../../auth/components/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthLayout
      title="إنشاء حساب"
      subtitle="انضم إلى مجتمع UniShare وابدأ رحلتك في مشاركة المعرفة"
    >
      <RegisterForm />

      <p className="mt-8 text-center text-sm text-slate-600">
        لديك حساب بالفعل؟

        <Link
          to="/login"
          className="mr-2 font-bold text-blue-600 transition hover:text-blue-700"
        >
          تسجيل الدخول
        </Link>
      </p>
    </AuthLayout>
  );
}
