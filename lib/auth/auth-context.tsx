"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ADMIN_ROLE_LIST,
  auth,
  db,
  getFirebaseErrorCode,
  getReadableFirebaseError,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
  testConnection,
  toIsoString,
} from "@/lib/firebase/client";
import type { AuthActionResult, AuthContextType, User } from "@/types/auth";

export const AuthContext = createContext<AuthContextType | null>(null);

interface Props {
  children: ReactNode;
}

export function isAdminUserRole(user: Pick<User, "role" | "email"> | null | undefined): boolean {
  if (!user) return false;
  return (
    (ADMIN_ROLE_LIST as readonly string[]).includes(user.role) ||
    isAdminEmail(user.email)
  );
}

const inFlightProfileResolutions = new Map<string, Promise<User>>();

async function resolveUserProfileInner(fbUser: FirebaseUser, extraPhone?: string): Promise<User> {
  const email = (fbUser.email ?? "").trim();
  const hasPasswordProvider = fbUser.providerData.some(
    (p) => p.providerId === "password"
  );
  const rawDefaultName =
    fbUser.displayName || (email ? email.split("@")[0] : "Pizza Lover");
  const defaultName = rawDefaultName.trim().slice(0, 100) || "Pizza Lover";
  const safeAvatarUrl =
    fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : null;

  let role = isAdminEmail(email) ? "SUPER_ADMIN" : "CUSTOMER";
  let name = defaultName;
  let phone = (extraPhone ?? fbUser.phoneNumber ?? "").trim().slice(0, 30);
  let createdAt = new Date().toISOString();
  let totalOrders = 0;

  if (fbUser.emailVerified && email.length > 0) {
    try {
      // Ensure Firebase Auth ID token is ready before executing Firestore security-gated requests
      await fbUser.getIdToken();

      const adminRef = doc(db, "admins", fbUser.uid);
      const adminDocSnap = await getDoc(adminRef);
      if (adminDocSnap.exists()) {
        const adminData = adminDocSnap.data();
        if (adminData.role) role = String(adminData.role);
      }

      const userRef = doc(db, "users", fbUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const d = userSnap.data();
        name = String(d.name || defaultName);
        phone = String(d.phone ?? phone ?? "");
        if (!isAdminEmail(email) && !adminDocSnap.exists() && d.role) {
          role = String(d.role);
        }
        createdAt = toIsoString(d.createdAt);
        totalOrders = Number(d.totalOrders ?? 0);
      } else {
        try {
          await setDoc(userRef, {
            uid: fbUser.uid,
            name: defaultName,
            email: email.slice(0, 254),
            phone,
            role,
            isActive: true,
            avatarUrl: safeAvatarUrl,
            totalOrders: 0,
            totalSpent: 0,
            lastOrderAt: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (createUserErr) {
          // If another tab or concurrent flow created the doc first, read the persisted profile
          const retrySnap = await getDoc(userRef);
          if (retrySnap.exists()) {
            const d = retrySnap.data();
            name = String(d.name || defaultName);
            phone = String(d.phone ?? phone ?? "");
            createdAt = toIsoString(d.createdAt);
            totalOrders = Number(d.totalOrders ?? 0);
          } else {
            throw createUserErr;
          }
        }
      }

      if (isAdminEmail(email) && !adminDocSnap.exists()) {
        try {
          await setDoc(adminRef, {
            uid: fbUser.uid,
            email: email.slice(0, 254),
            role: "SUPER_ADMIN",
            createdAt: serverTimestamp(),
          });
        } catch (createAdminErr) {
          const retryAdminSnap = await getDoc(adminRef);
          if (!retryAdminSnap.exists()) {
            throw createAdminErr;
          }
        }
      }

      try {
        const ordSnap = await getDocs(
          query(collection(db, "orders"), where("userId", "==", fbUser.uid))
        );
        totalOrders = ordSnap.size;
      } catch {
        // Keep stored count
      }
    } catch (err) {
      console.warn("Profile resolution fallback:", err);
    }
  }

  return {
    id: fbUser.uid,
    name,
    email,
    phone,
    role,
    avatarUrl: safeAvatarUrl,
    emailVerified: fbUser.emailVerified,
    createdAt,
    totalOrders,
    hasPasswordProvider,
  };
}

async function resolveUserProfile(fbUser: FirebaseUser, extraPhone?: string): Promise<User> {
  const existing = inFlightProfileResolutions.get(fbUser.uid);
  if (existing && extraPhone === undefined) {
    return existing;
  }

  const runPromise = (async () => {
    if (existing) {
      await existing.catch(() => undefined);
    }
    return resolveUserProfileInner(fbUser, extraPhone);
  })();

  inFlightProfileResolutions.set(fbUser.uid, runPromise);
  try {
    return await runPromise;
  } finally {
    if (inFlightProfileResolutions.get(fbUser.uid) === runPromise) {
      inFlightProfileResolutions.delete(fbUser.uid);
    }
  }
}

export function AuthProvider({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      try {
        const idToken = await fbUser.getIdToken();
        const resolved = await resolveUserProfile(fbUser);
        setToken(idToken);
        setUser(resolved);
      } catch {
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      try {
        const normalizedEmail = email.trim().toLowerCase();
        const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const idToken = await cred.user.getIdToken(true);
        const resolved = await resolveUserProfile(cred.user);
        setToken(idToken);
        setUser(resolved);
        return { success: true, user: resolved };
      } catch (err) {
        return {
          success: false,
          code: getFirebaseErrorCode(err),
          error: getReadableFirebaseError(err, "Invalid email or password."),
        };
      }
    },
    []
  );

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const res = await loginWithEmail(email, password);
      return res.success;
    },
    [loginWithEmail]
  );

  const loginWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken(true);
      const resolved = await resolveUserProfile(cred.user);
      setToken(idToken);
      setUser(resolved);
      return { success: true, user: resolved };
    } catch (err) {
      return {
        success: false,
        code: getFirebaseErrorCode(err),
        error: getReadableFirebaseError(err, "Google sign-in failed."),
      };
    }
  }, []);

  const register = useCallback(
    async (
      name: string,
      email: string,
      phone: string,
      password: string
    ): Promise<boolean> => {
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        throw new Error(
          "Password must be at least 8 characters and include 1 uppercase letter and 1 number."
        );
      }
      try {
        const normalizedEmail = email.trim().toLowerCase();
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-fatal if verification email rate-limited
        }
        const idToken = await cred.user.getIdToken(true);
        const resolved = await resolveUserProfile(cred.user, phone.trim());
        setToken(idToken);
        setUser({ ...resolved, name: name.trim(), phone: phone.trim() });
        return true;
      } catch (err) {
        throw new Error(getReadableFirebaseError(err, "Registration failed."));
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    const idToken = await fbUser.getIdToken(true);
    const resolved = await resolveUserProfile(fbUser);
    setToken(idToken);
    setUser(resolved);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      return { success: false, message: "Please log in first." };
    }
    try {
      await sendEmailVerification(fbUser);
      return {
        success: true,
        message: `Verification email sent to ${fbUser.email}. Check your inbox and spam folder.`,
      };
    } catch (err) {
      return {
        success: false,
        message: getReadableFirebaseError(err, "Could not send verification email right now."),
      };
    }
  }, []);

  const reloadVerification = useCallback(async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return false;
    await fbUser.reload();
    const idToken = await fbUser.getIdToken(true);
    const resolved = await resolveUserProfile(fbUser);
    setToken(idToken);
    setUser(resolved);
    return fbUser.emailVerified;
  }, []);

  const updateUserProfile = useCallback(async (name: string, phone: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error("Not authenticated.");
    if (!fbUser.emailVerified) {
      throw new Error("Please verify your email address before updating your profile.");
    }
    await updateProfile(fbUser, { displayName: name.trim() });
    try {
      await updateDoc(doc(db, "users", fbUser.uid), {
        name: name.trim(),
        phone: phone.trim(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
    }
    const resolved = await resolveUserProfile(fbUser, phone.trim());
    setUser(resolved);
  }, []);

  const changeUserPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.email) {
        throw new Error("Please sign in with your email and password first.");
      }
      if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        throw new Error(
          "New password must be at least 8 characters and include 1 uppercase letter and 1 number."
        );
      }
      try {
        const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
        await reauthenticateWithCredential(fbUser, cred);
        await updatePassword(fbUser, newPassword);
      } catch (err) {
        throw new Error(getReadableFirebaseError(err, "Failed to update password."));
      }
    },
    []
  );

  const linkEmailPassword = useCallback(async (newPassword: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw new Error("Please sign in with Google first to set a password.");
    }
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      throw new Error(
        "Password must be at least 8 characters and include 1 uppercase letter and 1 number."
      );
    }
    try {
      const cred = EmailAuthProvider.credential(fbUser.email.trim().toLowerCase(), newPassword);
      await linkWithCredential(fbUser, cred);
      await fbUser.reload();
      const idToken = await fbUser.getIdToken(true);
      const resolved = await resolveUserProfile(fbUser);
      setToken(idToken);
      setUser(resolved);
    } catch (err) {
      throw new Error(getReadableFirebaseError(err, "Failed to set password."));
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err) {
      throw new Error(getReadableFirebaseError(err, "Unable to send password reset email."));
    }
  }, []);

  const confirmResetPassword = useCallback(
    async (oobCode: string, newPassword: string) => {
      try {
        await confirmPasswordReset(auth, oobCode, newPassword);
      } catch (err) {
        throw new Error(getReadableFirebaseError(err, "Reset link is invalid or expired."));
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        loginWithEmail,
        loginWithGoogle,
        register,
        logout,
        refreshProfile,
        resendVerificationEmail,
        reloadVerification,
        updateUserProfile,
        changeUserPassword,
        linkEmailPassword,
        sendPasswordReset,
        confirmResetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}