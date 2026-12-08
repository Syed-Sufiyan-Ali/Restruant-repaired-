"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, Mail, Phone, Lock, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth/useAuth";
import { isAdminUserRole } from "@/lib/auth/auth-context";

export default function RegisterForm() {
  const router = useRouter();
  const { register, loginWithGoogle } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [registeredNotice, setRegisteredNotice] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await register(name, email, phone, password);
      setRegisteredNotice(true);
      setTimeout(() => {
        router.push("/profile");
        router.refresh();
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignup() {
    setGoogleLoading(true);
    setError("");
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (!res.success || !res.user) {
      setError(res.error || "Google sign-in failed.");
      return;
    }
    if (isAdminUserRole(res.user)) {
      router.push("/admin/dashboard");
    } else {
      router.push("/profile");
    }
    router.refresh();
  }

  return (
    <div className="max-w-md w-full bg-white rounded-3xl shadow-lg border border-gray-100 p-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-gray-900">
          Create Account 🍕
        </h1>
        <p className="text-gray-500 mt-2">
          Join Pizza Town today
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignup}
        disabled={googleLoading || loading}
        className="w-full mb-5 border border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-800 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2.5 disabled:opacity-60"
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
        {googleLoading ? "Connecting..." : "Continue with Google"}
      </button>

      <div className="relative flex items-center justify-center mb-5">
        <div className="border-t border-gray-200 w-full" />
        <span className="bg-white px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
          or register
        </span>
        <div className="border-t border-gray-200 w-full" />
      </div>

      {registeredNotice ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center space-y-2">
          <p className="text-sm font-bold text-green-800">Account created!</p>
          <p className="text-xs text-green-700">
            We sent a verification link to <strong>{email}</strong>. Taking you to your account...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">
              Full Name
            </label>
            <div className="relative">
              <User
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Syed Sufiyan Ali"
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:border-red-500 outline-none text-gray-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:border-red-500 outline-none text-gray-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">
              Phone Number
            </label>
            <div className="relative">
              <Phone
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XXXXXXXXX"
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:border-red-500 outline-none text-gray-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">
              Password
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
                placeholder="********"
                className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:border-red-500 outline-none text-gray-900"
              />
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Password must be at least <strong>8 characters</strong>, include
              <strong> 1 uppercase letter</strong> and
              <strong> 1 number</strong>.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-red-600 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-bold transition flex justify-center items-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              "Creating Account..."
            ) : (
              <>
                <UserPlus size={18} />
                Register
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link href="/login" className="text-red-500 font-semibold hover:underline">
          Login
        </Link>
      </div>
    </div>
  );
}