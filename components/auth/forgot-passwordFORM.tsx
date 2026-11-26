"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, Send } from "lucide-react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentMessage, setSentMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSentMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "Unable to send reset link. Please try again.");
      } else {
        setSentMessage(
          json.message || "If that email exists, a password reset link has been sent."
        );
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-lg p-8 border border-gray-100">
      <div className="text-center mb-8">
        <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Mail size={26} />
        </div>
        <h1 className="text-3xl font-black text-gray-900">Forgot Password</h1>
        <p className="text-gray-500 mt-2 text-sm">
          Enter your email and we&apos;ll send you a link to reset your password.
        </p>
      </div>

      {sentMessage ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center space-y-3">
          <CheckCircle2 size={28} className="text-green-600 mx-auto" />
          <p className="text-sm font-semibold text-green-800">{sentMessage}</p>
          <p className="text-xs text-green-700">
            Check your inbox and follow the reset link within 1 hour.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-red-500 hover:underline pt-2"
          >
            <ArrowLeft size={15} /> Back to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="font-semibold text-sm mb-2 block text-gray-700">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-sm focus:border-red-500 outline-none"
                placeholder="you@example.com"
              />
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-bold transition flex justify-center items-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              "Sending Reset Link..."
            ) : (
              <>
                <Send size={16} />
                Send Reset Link
              </>
            )}
          </button>

          <div className="text-center pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-red-500"
            >
              <ArrowLeft size={14} /> Back to Login
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
