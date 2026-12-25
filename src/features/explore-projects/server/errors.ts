import type { ReviewIssue } from "../domain/review";

export type ProjectErrorCode =
  | "not-found"
  | "conflict"
  | "slug-taken"
  | "slug-locked"
  | "invalid-state"
  | "invalid-asset"
  | "too-large"
  | "review-failed";

const STATUS: Record<ProjectErrorCode, number> = {
  "not-found": 404,
  conflict: 409,
  "slug-taken": 409,
  "slug-locked": 409,
  "invalid-state": 409,
  "invalid-asset": 422,
  "too-large": 413,
  "review-failed": 422,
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
