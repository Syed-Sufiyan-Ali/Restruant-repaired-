"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Lock } from "lucide-react";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!token) {
      setError("Reset token is missing or invalid. Please request a new link.");
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must be at least 8 characters and include an uppercase letter and number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "Reset link is invalid or expired.");
      } else {
        setSuccess(json.message || "Password reset successfully!");
        setTimeout(() => router.push("/login"), 1800);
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
          <KeyRound size={26} />
        </div>
        <h1 className="text-3xl font-black text-gray-900">Reset Password</h1>
        <p className="text-gray-500 mt-2 text-sm">
          Choose a strong new password for your Pizza Town account.
        </p>
      </div>

      {!token ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center space-y-3">
          <p className="text-sm font-semibold text-red-700">
            No reset token found in this URL.
          </p>
          <Link
            href="/forgot-password"
            className="inline-block bg-red-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-red-600"
          >
            Request New Reset Link
          </Link>
        </div>
      ) : success ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center space-y-2">
          <CheckCircle2 size={28} className="text-green-600 mx-auto" />
          <p className="text-sm font-semibold text-green-800">{success}</p>
          <p className="text-xs text-green-700">Redirecting you to login…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-semibold text-sm mb-2 block text-gray-700">
              New Password
            </label>
            <div className="relative">
              <Lock
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-sm focus:border-red-500 outline-none"
                placeholder="At least 8 chars, 1 uppercase, 1 number"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-sm mb-2 block text-gray-700">
              Confirm Password
            </label>
            <div className="relative">
              <Lock
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-sm focus:border-red-500 outline-none"
                placeholder="Re-enter password"
              />
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-bold transition disabled:opacity-60"
          >
            {loading ? "Resetting Password..." : "Update Password"}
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
