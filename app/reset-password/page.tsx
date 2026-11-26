import { Suspense } from "react";
import ResetPasswordForm from "@/components/auth/reset-passwordFORM";

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4 pt-24 pb-16">
      <Suspense
        fallback={
          <div className="text-center text-gray-500 text-sm">Loading reset form...</div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
