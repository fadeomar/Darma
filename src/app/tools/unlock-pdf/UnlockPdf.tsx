"use client";

import { useState } from "react";
import { InlineError } from "@/components/ui";
import { readLock, UnlockError, unlockPdf } from "@/features/pdf/passwords";
import { checkPdfFile, PdfError, pdfErrorMessage } from "@/features/pdf/pdfFile";
import { DocToolForm } from "@/features/pdf/ui/DocToolForm";
import { PasswordField } from "@/features/pdf/ui/PasswordField";
import { SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, secondaryText } from "@/features/pdf/ui/parts";

class NotLocked extends Error {}

export default function UnlockPdf() {
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  return (
    <DocToolForm<"password" | "limited">
      kind="PDF" accept="application/pdf,.pdf" dropType="application/pdf" limits="One file, up to 50 MB." action="Unlock PDF"
      open={async (file, signal) => {
        setPassword("");
        await checkPdfFile(file);
        const lock = await readLock(new Uint8Array(await file.arrayBuffer()), signal);
        if (lock === "broken") throw new PdfError("broken");
        if (lock === "open") throw new NotLocked();
        return lock;
      }}
      run={async ({ file, base, details, signal }) => {
        if (!password) throw new SettingError("Enter the password for this PDF.", "unlock-password");
        try {
          const blob = await unlockPdf(new Uint8Array(await file.arrayBuffer()), password, signal);
          setPassword("");
          setShown(false);
          return { files: [{ name: `${base}-unlocked.pdf`, blob }], title: "Your PDF is unlocked", summary: "The new copy opens without a password. Your original file is still protected." };
        } catch (problem) {
          if (problem instanceof UnlockError && problem.problem === "wrong-password") throw new SettingError("That is not the password for this PDF. Check capital letters and try again.", "unlock-password");
          if (problem instanceof UnlockError && problem.problem === "owner-password") throw new SettingError(details === "limited" ? "That is not the owner's password. Ask the person who made the PDF." : "That password opens the PDF, but its owner limited what others can change. Enter the owner's password.", "unlock-password");
          throw problem;
        }
      }}
      explain={(problem) => problem instanceof NotLocked ? "This PDF has no password, so there is nothing to unlock."
        : problem instanceof UnlockError ? "This PDF uses a kind of protection we cannot open. It may need a certificate or a special program."
        : pdfErrorMessage(problem)}
    >
      {({ details, settingError }) => (
        <div className="max-w-md space-y-3">
          {details === "limited" ? <p className={secondaryText}>This PDF opens without a password, but its owner limited printing, copying or changes. To remove those limits you need the owner&apos;s password.</p> : null}
          <PasswordField id="unlock-password" label={details === "limited" ? "Owner's password" : "Password"} value={password} shown={shown} invalid={Boolean(settingError)} errorId="unlock-error" onChange={setPassword} />
          <InlineError id="unlock-error">{settingError?.message}</InlineError>
          <Check checked={shown} onChange={setShown}>Show the password</Check>
        </div>
      )}
    </DocToolForm>
  );
}
