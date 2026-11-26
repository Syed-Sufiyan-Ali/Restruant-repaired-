import { SignJWT, jwtVerify, JWTPayload } from "jose";

export interface AppJWTPayload extends JWTPayload {
  sub: string;
  email: string;
  role: string;
}

function getJwtSecret(): Uint8Array {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return new TextEncoder().encode(envSecret);
  }
  const g = globalThis as unknown as { __ptJwtSecret?: Uint8Array };
  if (!g.__ptJwtSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    g.__ptJwtSecret = bytes;
  }
  return g.__ptJwtSecret;
}

export async function signToken(payload: AppJWTPayload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN || "7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<AppJWTPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret());

  return payload as unknown as AppJWTPayload;
}

export function decodeToken() {
  return null;
}