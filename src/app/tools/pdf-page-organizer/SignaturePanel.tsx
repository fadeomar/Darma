"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { editorButton, editorHint, editorInput, editorPrimary, pressed } from "@/features/pdf/page/editorStyles";
import { useNoTouchGestures } from "@/features/pdf/page/useNoTouchGestures";
import { drawTypedSignature, readDrawnSignature, readSignatureImage, type MarkImage } from "./markImages";

export type Signature = MarkImage & { id: string; label: string };
type Method = "draw" | "type" | "upload";

export function SignaturePanel({
  saved, onChoose, onForget,
}: {
  saved: Signature[];
  onChoose: (signature: Signature) => void;
  onForget: (id: string) => void;
}) {
  const [method, setMethod] = useState<Method>("draw");
  const choose = (image: MarkImage, label: string) => onChoose({ ...image, label, id: crypto.randomUUID() });

  return (
    <div className="grid grid-cols-1 gap-3">
      {/* First, so the drawing box shows on a phone without scrolling. */}
      <div role="group" aria-label="New signature method" className="grid grid-cols-3 gap-2">
        {(["draw", "type", "upload"] as const).map((option) => (
          <button key={option} type="button" aria-pressed={method === option} className={`${editorButton} ${pressed} capitalize`} onClick={() => setMethod(option)}>{option}</button>
        ))}
      </div>
      {method === "draw" && <Draw onDone={(image) => choose(image, "Drawn signature")} />}
      {method === "type" && <Type onDone={(image) => choose(image, "Typed signature")} />}
      {method === "upload" && <Upload onDone={(image) => choose(image, "Signature image")} />}
      {saved.length > 0 && (
        <section aria-labelledby="pdf-saved-signatures" className="grid grid-cols-1 gap-2">
          <h4 id="pdf-saved-signatures" className="text-sm font-bold">Use again</h4>
          <ul className="grid grid-cols-1 gap-2">
            {saved.map((signature, index) => (
              <li key={signature.id} className="flex gap-2">
                <button type="button" className={`${editorButton} min-w-0 flex-1 bg-white p-1 hover:bg-white`} aria-label={`Use ${signature.label.toLowerCase()} ${index + 1}`} onClick={() => onChoose(signature)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, never fetched */}
                  <img src={signature.png} alt="" className="h-9 max-w-full object-contain" />
                </button>
                <button type="button" className={editorButton} aria-label={`Forget signature ${index + 1}`} onClick={() => onForget(signature.id)}><X aria-hidden className="size-4" /></button>
              </li>
            ))}
          </ul>
          <p className={editorHint}>Kept only until you close or reload this page.</p>
        </section>
      )}
      <p className={editorHint}>
        A visible signature is a picture on the page. It is not a certificate-based digital signature: it does not prove who signed or show later changes.
      </p>
    </div>
  );
}

/** Keeps the main action on screen while a short sheet scrolls. */
function Actions({ children }: { children: ReactNode }) {
  return <div className="sticky -bottom-2 z-10 -mx-1 grid auto-cols-fr grid-flow-col gap-2 bg-[var(--color-surface-base)] px-1 py-2">{children}</div>;
}

function Draw({ onDone }: { onDone: (image: MarkImage) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<number | null>(null);
  const [hasInk, setHasInk] = useState(false);
  useNoTouchGestures(canvas, () => true);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * event.currentTarget.width / box.width,
      y: (event.clientY - box.top) * event.currentTarget.height / box.height,
    };
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      <canvas
        ref={canvas}
        width={600}
        height={200}
        role="img"
        aria-label={hasInk ? "Signature drawing area, has a drawing" : "Signature drawing area, empty"}
        aria-describedby="pdf-signature-help"
        className="aspect-[3/1] w-full touch-none rounded-lg border border-dashed border-[#6b7280] bg-white"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          const ctx = event.currentTarget.getContext("2d")!;
          const { x, y } = point(event);
          event.currentTarget.setPointerCapture(event.pointerId);
          drawing.current = event.pointerId;
          ctx.lineWidth = 5;
          ctx.strokeStyle = "#172238";
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 0.1, y);
          ctx.stroke();
          setHasInk(true);
        }}
        onPointerMove={(event) => {
          if (drawing.current !== event.pointerId) return;
          const ctx = event.currentTarget.getContext("2d")!;
          const { x, y } = point(event);
          ctx.lineTo(x, y);
          ctx.stroke();
        }}
        onLostPointerCapture={() => { drawing.current = null; }}
      />
      <Actions>
        <button type="button" className={editorButton} aria-disabled={!hasInk} onClick={() => {
          canvas.current?.getContext("2d")?.clearRect(0, 0, canvas.current.width, canvas.current.height);
          setHasInk(false);
        }}>Clear</button>
        <button type="button" className={editorPrimary} aria-disabled={!hasInk} onClick={() => {
          const image = hasInk && canvas.current && readDrawnSignature(canvas.current);
          if (image) onDone(image);
        }}>Choose position</button>
      </Actions>
      <p id="pdf-signature-help" className={editorHint}>Draw with a mouse, finger or pen. With a keyboard, use Type or Upload.</p>
    </div>
  );
}

function Type({ onDone }: { onDone: (image: MarkImage) => void }) {
  const [name, setName] = useState("");
  return (
    <form className="grid grid-cols-1 gap-2" onSubmit={(event) => {
      event.preventDefault();
      const image = name.trim() && drawTypedSignature(name.trim());
      if (image) onDone(image);
    }}>
      <label className="grid gap-1 text-sm font-bold">
        Name to sign
        <input className={editorInput} value={name} dir="auto" maxLength={60} autoComplete="off" onChange={(event) => setName(event.currentTarget.value)} />
      </label>
      {name.trim() && (
        <p aria-hidden="true" dir="auto" className="truncate rounded-lg border border-[var(--color-border-default)] bg-white px-3 py-2 text-3xl text-[#172238]" style={{ fontFamily: '"Segoe Script", "Snell Roundhand", "Brush Script MT", "Dancing Script", cursive' }}>{name}</p>
      )}
      <Actions><button type="submit" className={editorPrimary} aria-disabled={!name.trim()}>Choose position</button></Actions>
    </form>
  );
}

function Upload({ onDone }: { onDone: (image: MarkImage) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const [image, setImage] = useState<MarkImage>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function open(file: File) {
    setLoading(true);
    setError("");
    try {
      const next = await readSignatureImage(file);
      if (!mounted.current) return;
      setImage(next);
      setName(file.name);
    } catch (failure) {
      if (!mounted.current) return;
      setImage(undefined);
      // Decoder errors are technical; only our own messages are shown as they are.
      setError(failure instanceof Error && failure.message.startsWith("Choose") ? failure.message : "Could not open that image. Choose a different PNG or JPEG.");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      <p className={editorHint}>PNG or JPEG, up to 5 MB. A transparent PNG will not hide the page behind it.</p>
      <input
        ref={input}
        aria-label="Signature image file"
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void open(file);
        }}
      />
      <button type="button" className={editorButton} aria-disabled={loading} onClick={() => !loading && input.current?.click()}>
        {loading ? "Opening image…" : image ? "Choose another image" : "Choose image"}
      </button>
      <p role="status" className="sr-only">{image ? `${name} is ready to place.` : ""}</p>
      {error && <p role="alert" className="text-sm font-semibold text-[var(--color-danger-text)]">{error}</p>}
      {image && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, never fetched */}
          <img src={image.png} alt={`Preview of ${name}`} className="max-h-20 w-full rounded-lg border border-[var(--color-border-default)] bg-white object-contain p-2" />
          <Actions><button type="button" className={editorPrimary} onClick={() => onDone(image)}>Choose position</button></Actions>
        </>
      )}
    </div>
  );
}
