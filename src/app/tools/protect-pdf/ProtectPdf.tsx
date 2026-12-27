"use client";

import { useState } from "react";
import { InlineError } from "@/components/ui";
import { MAX_PASSWORD_BYTES, passwordBytes, preparePasswords, protectPdf } from "@/features/pdf/passwords";
import { PasswordField } from "@/features/pdf/ui/PasswordField";
import { PdfToolForm, SettingError } from "@/features/pdf/ui/PdfToolForm";
import { Check, Notice, settingsGrid } from "@/features/pdf/ui/parts";

export default function ProtectPdf() {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [shown, setShown] = useState(false);
  const clear = () => { setPassword(""); setAgain(""); setShown(false); };
  return (
    <PdfToolForm
      action="Protect PDF"
      prepare={preparePasswords}
      onOpen={clear}
      run={async ({ file, base, signal }) => {
        if (Array.from(password).length < 8) throw new SettingError("Use at least 8 characters. A few unrelated words work well.", "protect-password");
        if (passwordBytes(password) > MAX_PASSWORD_BYTES) throw new SettingError("This password is too long for a PDF. Use a shorter one.", "protect-password");
        if (password !== password.trim()) throw new SettingError("Remove the space at the start or end. It is easy to miss when typing.", "protect-password");
        if (password !== again) throw new SettingError("The two passwords are different. Type them again.", "protect-again");
        const blob = await protectPdf(new Uint8Array(await file.arrayBuffer()), password, signal);
        clear();
        return { files: [{ name: `${base}-protected.pdf`, blob }], title: "Your PDF is protected", summary: "It now asks for the password (AES-256 encryption). Open it once to check, and send the password separately from the file." };
      }}
    >
      {({ settingError }) => (
        <div className="space-y-4">
          <div className={settingsGrid}>
            <PasswordField id="protect-password" label="Password" help="At least 8 characters." value={password} shown={shown} invalid={settingError?.field === "protect-password"} errorId="protect-error" onChange={setPassword} />
            <PasswordField id="protect-again" label="Password again" value={again} shown={shown} invalid={settingError?.field === "protect-again"} errorId="protect-error" onChange={setAgain} />
          </div>
          <InlineError id="protect-error">{settingError?.message}</InlineError>
          <Check checked={shown} onChange={setShown}>Show the password</Check>
          <Notice>Keep the password somewhere safe. Nobody can recover it, including us.</Notice>
        </div>
      )}
    </PdfToolForm>
  );
}
