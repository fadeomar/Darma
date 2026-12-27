import { ENGINE_FOLDER } from "./engineFiles";
import { runInWorker } from "./engineWorker";
import { PdfError } from "./pdfFile";

type Answer = { code: number; lines: string[]; output: Uint8Array<ArrayBuffer> | null };
/** Passed in by tests, which run qpdf without a worker. */
export type RunQpdf = (input: Uint8Array, args: string[], signal: AbortSignal) => Promise<Answer>;

const runQpdf: RunQpdf = (input, args, signal) => runInWorker<Answer>(`${ENGINE_FOLDER}/qpdf/worker.js`, { input, args }, signal);

/** Fetched when a file is opened, so the task also works if the connection drops. */
export async function preparePasswords() {
  await Promise.all(["worker.js", "qpdf.js", "qpdf.wasm"].map(async (name) => (await fetch(`${ENGINE_FOLDER}/qpdf/${name}`)).arrayBuffer()));
}

/** qpdf ends with 3 when it worked but had something to say. */
const worked = ({ code, output }: Answer) => (code === 0 || code === 3) && output !== null && output.length > 0;

/** Longer passwords are cut short by the PDF standard, so they are refused instead. */
export const MAX_PASSWORD_BYTES = 127;
export const passwordBytes = (password: string) => new TextEncoder().encode(password).length;

/** AES-256. The same password opens the file and allows changes to it. */
export async function protectPdf(input: Uint8Array, password: string, signal: AbortSignal, run: RunQpdf = runQpdf) {
  if (!password || passwordBytes(password) > MAX_PASSWORD_BYTES) throw new Error("The password length was not checked.");
  const answer = await run(input, ["/input.pdf", "--encrypt", `--user-password=${password}`, `--owner-password=${password}`, "--bits=256", "--", "/output.pdf"], signal);
  if (!worked(answer)) throw new PdfError(refused(answer) ? "already-protected" : "broken");
  // Proof from the new file itself, before anyone relies on it.
  const check = await run(answer.output!, ["--show-encryption", `--password=${password}`, "/input.pdf"], signal);
  if (!check.lines.some((line) => /AESv3/.test(line)) || await readLock(answer.output!, signal, run) !== "password") throw new PdfError("engine-failed");
  return new Blob([answer.output!], { type: "application/pdf" });
}

export type LockState = "open" | "password" | "limited" | "broken";

const refused = ({ lines }: Answer) => lines.some((line) => /invalid password/i.test(line));

/** What kind of lock the file has, before asking for anything. */
export async function readLock(input: Uint8Array, signal: AbortSignal, run: RunQpdf = runQpdf): Promise<LockState> {
  const needed = await run(input, ["--requires-password", "/input.pdf"], signal);
  if (refused(needed)) return "password";
  // 2: not locked. 3: locked, but opens without a password.
  if (needed.code === 3) return "limited";
  return needed.lines.some((line) => /can't find|unable to find|not a pdf/i.test(line)) ? "broken" : "open";
}

export type UnlockProblem = "wrong-password" | "owner-password" | "unsupported";
export class UnlockError extends Error {
  constructor(readonly problem: UnlockProblem) { super(problem); }
}

/**
 * Saves a copy without a password. The person must know the password. When the
 * owner limited what others can do, it must be the owner's password: qpdf could
 * ignore that limit, and this tool does not.
 */
export async function unlockPdf(input: Uint8Array, password: string, signal: AbortSignal, run: RunQpdf = runQpdf) {
  const details = await run(input, ["--show-encryption", `--password=${password}`, "/input.pdf"], signal);
  if (refused(details)) throw new UnlockError("wrong-password");
  if (details.code !== 0 && details.code !== 3) throw new UnlockError("unsupported");
  const owner = details.lines.some((line) => /supplied password is owner password/i.test(line));
  const limited = details.lines.some((line) => /: not allowed/i.test(line));
  if (limited && !owner) throw new UnlockError("owner-password");
  const answer = await run(input, [`--password=${password}`, "--decrypt", "/input.pdf", "/output.pdf"], signal);
  if (!worked(answer)) throw new UnlockError("unsupported");
  const check = await run(answer.output!, ["--is-encrypted", "/input.pdf"], signal);
  if (check.code !== 2) throw new PdfError("engine-failed");
  return new Blob([answer.output!], { type: "application/pdf" });
}
