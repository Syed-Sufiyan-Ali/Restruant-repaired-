"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, LogIn, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { isAdminUserRole } from "@/lib/auth/auth-context";
import { isAdminEmail } from "@/lib/firebase/client";

export default function LoginForm() {
  const router = useRouter();
  const { loginWithEmail, loginWithGoogle, sendPasswordReset } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorHint, setErrorHint] = useState("");
  const [resetNotice, setResetNotice] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setErrorHint("");
    setResetNotice("");

    const cleanEmail = email.trim().toLowerCase();
    const result = await loginWithEmail(cleanEmail, password);
    setLoading(false);

    if (!result.success || !result.user) {
      setError(result.error || "Invalid email or password.");
      const isCredError =
        !result.code ||
        result.code.includes("invalid-credential") ||
        result.code.includes("invalid-login-credentials") ||
        result.code.includes("wrong-password") ||
        result.code.includes("user-not-found");

      if (isCredError) {
        if (isAdminEmail(cleanEmail)) {
          setErrorHint(
            "If this admin email normally signs in with Google, your Gmail password will not work here. Click \"Continue with Google\" above, or send a password setup link below to create an email/password login."
          );
        } else {
          setErrorHint(
            "If you created your account with Google, click \"Continue with Google\" above—or use \"Send password setup link\" below to set a password for this email."
          );
        }
      }
      return;
    }

    if (isAdminUserRole(result.user)) {
      router.push("/admin/dashboard");
    } else {
      router.push("/profile");
    }
    router.refresh();
  }

  async function handleQuickReset() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Enter your email address first so we can send a setup/reset link.");
      return;
    }
    setResetLoading(true);
    setResetNotice("");
    try {
      await sendPasswordReset(cleanEmail);
      setResetNotice(
        `If an account exists for ${cleanEmail}, a password setup/reset link has been sent. Check your inbox and spam folder.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send password reset email.");
    } finally {
      setResetLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    setError("");
    setErrorHint("");
    setResetNotice("");

    const result = await loginWithGoogle();
    setGoogleLoading(false);

    if (!result.success || !result.user) {
      setError(result.error || "Google sign-in failed.");
      return;
    }

    if (isAdminUserRole(result.user)) {
      router.push("/admin/dashboard");
    } else {
      router.push("/profile");
    }
    router.refresh();
  }

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-lg p-8 border border-gray-100">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-gray-900">
          Welcome Back 🍕
        </h1>
        <p className="text-gray-500 mt-2">
          Login to your Pizza Town account
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading || loading}
        className="w-full mb-5 border border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-800 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.995-5.14H1.01v3.14C3.025 21.15 7.21 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.005 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.52 0 8.95 0 10.45c0 1.5.37 2.93 1.01 4.2l3.995-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.025 2.85 1.01 6.85l3.995 3.14C5.99 7.04 8.75 4.75 12 4.75Z"
          />
        </svg>
        {googleLoading ? "Signing in with Google..." : "Continue with Google"}
      </button>

      <div className="relative flex items-center justify-center mb-5">
        <div className="border-t border-gray-200 w-full" />
        <span className="bg-white px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
          or email
        </span>
        <div className="border-t border-gray-200 w-full" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="font-semibold text-sm mb-2 block text-gray-800">
            Email
          </label>
          <div className="relative">
            <Mail
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:border-red-500 outline-none text-gray-900"
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div>
          <label className="font-semibold text-sm mb-2 block text-gray-800">
            Password
          </label>
          <div className="relative">
            <Lock
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-200 rounded-xl pl-11 pr-11 py-3 focus:border-red-500 outline-none text-gray-900"
              placeholder="********"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-red-700 text-sm space-y-2">
            <p className="font-semibold">{error}</p>
            {errorHint && (
              <p className="text-xs text-red-600 leading-relaxed">{errorHint}</p>
            )}
            {errorHint && (
              <button
                type="button"
                onClick={handleQuickReset}
                disabled={resetLoading}
                className="text-xs font-bold text-red-700 underline hover:text-red-900 disabled:opacity-60 cursor-pointer"
              >
                {resetLoading ? "Sending link..." : "Send password setup / reset link"}
              </button>
            )}
          </div>
        )}

        {resetNotice && (
          <div className="rounded-xl bg-green-50 border border-green-200 px-3.5 py-2.5 text-green-700 text-xs font-medium leading-relaxed">
            {resetNotice}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-bold transition flex justify-center items-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            "Signing In..."
          ) : (
            <>
              <LogIn size={18} />
              Login
            </>
          )}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-gray-400">
        <ShieldCheck size={13} className="text-red-400" />
        <span>Admin accounts automatically redirect to the Admin Portal</span>
      </div>

      <div className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="text-red-500 hover:underline">
          Forgot Password?
        </Link>
      </div>

      <div className="mt-3 text-center text-sm text-gray-600">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="text-red-500 font-semibold hover:underline">
          Register
        </Link>
      </div>
    </div>
  );
}