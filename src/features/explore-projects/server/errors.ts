import { Prisma } from "@prisma/client";

import type { ReviewIssue } from "../domain/review";

export type ProjectErrorCode =
  | "not-found"
  | "conflict"
  | "slug-taken"
  | "slug-locked"
  | "invalid-state"
  | "invalid-asset"
  | "too-large"
  | "review-failed"
  | "already-saved"
  | "storage-not-ready"
  | "storage-unavailable"
  | "storage-busy";

const STATUS: Record<ProjectErrorCode, number> = {
  "not-found": 404,
  conflict: 409,
  "slug-taken": 409,
  "slug-locked": 409,
  "invalid-state": 409,
  "invalid-asset": 422,
  "too-large": 413,
  "review-failed": 422,
  "already-saved": 409,
  "storage-not-ready": 503,
  "storage-unavailable": 503,
  "storage-busy": 503,
};

/** An expected failure whose message is safe to show to an administrator. */
export class ProjectError extends Error {
  readonly name = "ProjectError";
  readonly status: number;

  constructor(
    readonly code: ProjectErrorCode,
    message: string,
    readonly issues: ReviewIssue[] = [],
  ) {
    super(message);
    this.status = STATUS[code];
  }
}

const MISSING_SCHEMA = new Set(["P2021", "P2022"]);
const UNREACHABLE = new Set(["P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1011", "P1017", "P2024"]);
const BUSY = new Set(["P2028", "P2034"]);

/**
 * Turns a storage failure into something an administrator can act on. The
 * original error is for the server log only: it can name hosts and tables.
 * Returns null for anything unrecognised.
 */
export function toStorageError(error: unknown): ProjectError | null {
  const notReady = () =>
    new ProjectError(
      "storage-not-ready",
      "Project storage has not been set up on this site, so nothing was saved. Trying again will not help until a developer sets it up. Keep a copy of your work.",
    );
  const unavailable = () =>
    new ProjectError("storage-unavailable", "Darma could not reach its project storage, so the change is not confirmed. Wait a moment, then try again.");

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return UNREACHABLE.has(error.errorCode ?? "") || !error.errorCode ? unavailable() : notReady();
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // Raw queries report a missing table through the Postgres code instead.
    if (MISSING_SCHEMA.has(error.code) || (error.code === "P2010" && error.meta?.code === "42P01")) return notReady();
    if (UNREACHABLE.has(error.code)) return unavailable();
    if (BUSY.has(error.code)) return new ProjectError("storage-busy", "Project storage is busy, so nothing was changed. Wait a moment, then try again.");
  }
  return null;
}
