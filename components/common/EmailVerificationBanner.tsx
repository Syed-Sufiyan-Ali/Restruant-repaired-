"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";

export default function EmailVerificationBanner({
  contextLabel = "sync your cart, place signed-in orders, and save addresses or bookings",
}: {
  contextLabel?: string;
}) {
  const { user, resendVerificationEmail, reloadVerification } = useAuth();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  if (!user || user.emailVerified) return null;

  async function handleResend() {
    setSending(true);
    setNotice(null);
    const res = await resendVerificationEmail();
    setNotice({ type: res.success ? "success" : "error", text: res.message });
    setSending(false);
  }

  async function handleRefresh() {
    setChecking(true);
    setNotice(null);
    try {
      const verified = await reloadVerification();
      if (verified) {
        setNotice({ type: "success", text: "Email verified! Your account is unlocked." });
      } else {
        setNotice({
          type: "error",
          text: "Not verified yet. Open the verification link sent to your email inbox first.",
        });
      }
    } catch {
      setNotice({ type: "error", text: "Could not refresh status right now." });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={18} />
          </div>
          <div>
            <p className="text-sm font-bold text-amber-950">
              Verify your email ({user.email})
            </p>
            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
              Please verify your email address to {contextLabel}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResend}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-bold transition disabled:opacity-60"
          >
            <Mail size={13} />
            {sending ? "Sending..." : "Send Verification Email"}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 px-3.5 py-2 text-xs font-bold transition disabled:opacity-60"
          >
            <RefreshCw size={13} className={checking ? "animate-spin" : ""} />
            {checking ? "Checking..." : "I've Verified"}
          </button>
        </div>
      </div>

      {notice && (
        <p
          className={`mt-3 text-xs font-semibold flex items-center gap-1.5 ${
            notice.type === "success" ? "text-green-700" : "text-red-600"
          }`}
        >
          {notice.type === "success" && <CheckCircle2 size={14} />}
          {notice.text}
        </p>
      )}
    </div>
  );
}
