"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  Timestamp,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "@/firebase-applet-config.json";

export const ADMIN_EMAILS = [
  "syedsufiyanali2007890@gmail.com",
  "syedsufiyanali636@gmail.com",
] as const;

export const ADMIN_ROLE_LIST = ["SUPER_ADMIN", "ADMIN", "MANAGER"] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "";
}

export function getReadableFirebaseError(err: unknown, fallback = "Something went wrong."): string {
  const code = getFirebaseErrorCode(err);
  const raw = `${code} ${err instanceof Error ? err.message : String(err)}`;
  if (raw.includes("auth/operation-not-allowed")) {
    return "Email/Password login is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password).";
  }
  if (raw.includes("auth/unauthorized-domain")) {
    return "This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).";
  }
  if (raw.includes("auth/invalid-email")) {
    return "Please enter a valid email address.";
  }
  if (raw.includes("auth/missing-password")) {
    return "Please enter your password.";
  }
  if (raw.includes("auth/user-disabled")) {
    return "This account has been disabled. Please contact support.";
  }
  if (raw.includes("auth/network-request-failed")) {
    return "Network error while contacting authentication service. Please check your connection and try again.";
  }
  if (
    raw.includes("auth/invalid-credential") ||
    raw.includes("auth/invalid-login-credentials") ||
    raw.includes("INVALID_LOGIN_CREDENTIALS") ||
    raw.includes("auth/wrong-password") ||
    raw.includes("auth/user-not-found")
  ) {
    return "Invalid email or password.";
  }
  if (raw.includes("auth/email-already-in-use") || raw.includes("auth/credential-already-in-use")) {
    return "An account with this email already exists.";
  }
  if (raw.includes("auth/provider-already-linked")) {
    return "A password is already linked to this account. Use Change Password instead.";
  }
  if (raw.includes("auth/weak-password")) {
    return "Password should be at least 6 characters (8+ with uppercase and number recommended).";
  }
  if (raw.includes("auth/too-many-requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (raw.includes("auth/popup-closed-by-user")) {
    return "Sign-in window was closed before completing.";
  }
  if (raw.includes("auth/popup-blocked")) {
    return "Browser blocked the sign-in popup. Please allow popups for this site and try again.";
  }
  if (raw.includes("auth/requires-recent-login")) {
    return "For security, please log out and sign back in before updating your password.";
  }
  if (raw.includes("auth/invalid-action-code") || raw.includes("auth/expired-action-code")) {
    return "This password reset link is invalid or has expired. Please request a new one.";
  }
  if (raw.includes("permission-denied") || raw.includes("Missing or insufficient permissions")) {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      return "Please verify your email address before performing this action.";
    }
    return fallback !== "Something went wrong."
      ? fallback
      : "Permission denied by Firestore rules. Check your admin role or deploy the latest firestore.rules.";
  }
  return fallback;
}

let connectionChecked = false;

export async function testConnection(): Promise<void> {
  if (connectionChecked || typeof window === "undefined") return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === "object" && val !== null && "toDate" in val && typeof (val as { toDate: () => Date }).toDate === "function") {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}
