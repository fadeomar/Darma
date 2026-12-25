import { jwtVerify, SignJWT } from "jose";


const AUDIENCE = "explore-draft-content";
const LIFETIME_SECONDS = 4 * 60 * 60;

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("Missing AUTH_SECRET");
  return new TextEncoder().encode(value);
}

/**
 * An isolated frame sends no cookies, so it cannot prove who opened it. This
 * token grants read access to one draft's files, for a few hours, and nothing
 * else: it has no session or role claims, so the login check rejects it.
 */
export async function signDraftContentToken(projectId: string): Promise<string> {
  return new SignJWT({ pid: projectId })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + LIFETIME_SECONDS)
    .sign(secret());
}

export async function verifyDraftContentToken(token: string): Promise<string | null> {
  if (token.length > 1000) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE, algorithms: ["HS256"] });
    return typeof payload.pid === "string" ? payload.pid : null;
  } catch {
    return null;
  }
}

export async function getDraftContentBasePath(projectId: string): Promise<string> {
  return `/explore-content/draft/${await signDraftContentToken(projectId)}/`;
}

export function getPublishedContentBasePath(projectId: string, revisionNumber: number): string {
  return `/explore-content/published/${encodeURIComponent(projectId)}/${revisionNumber}/`;
}

