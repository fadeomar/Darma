"use client";

import { useEffect, useRef, useState } from "react";
import { loadSample, MEGAPIXEL, openRaster } from "./raster";

export type SelectedImage = { key: number; name: string; bitmap: ImageBitmap };
export const imageAccept = "image/png,image/jpeg,.png,.jpg,.jpeg";
export const controlFocus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]";
export const checkerboard = "bg-[repeating-conic-gradient(#d4d4d8_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]";

export function useImageSet(limit: number, megapixels: number) {
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<SelectedImage[]>([]);
  const mounted = useRef(false);
  const pending = useRef(false);
  const sequence = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      current.current.forEach(({ bitmap }) => bitmap.close());
      current.current = [];
    };
  }, []);

  function update(next: SelectedImage[]) {
    if (!mounted.current) return;
    for (const img of current.current) {
      if (!next.includes(img)) img.bitmap.close();
    }
    current.current = next;
    setImages(next);
  }

  async function load(source: File[] | (() => Promise<File[]>), replace = false) {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setError("");
    const loaded: SelectedImage[] = [];
    try {
      const files = typeof source === "function" ? await source() : source;
      if (!files.length || !mounted.current) return;
      const retained = replace ? [] : current.current;
      if (files.length + retained.length > limit) throw new Error(`Choose up to ${limit} images.`);
      let pixels = retained.reduce((total, { bitmap }) => total + bitmap.width * bitmap.height, 0);
      for (const file of files) {
        const bitmap = await openRaster(file, false);
        loaded.push({ key: ++sequence.current, name: file.name, bitmap });
        if (!mounted.current) return;
        pixels += bitmap.width * bitmap.height;
        if (pixels > megapixels * MEGAPIXEL) throw new Error(`Use up to ${megapixels} megapixels across these images.`);
      }
      update([...retained, ...loaded]);
      loaded.length = 0;
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : "Could not load the image.");
    } finally {
      loaded.forEach(({ bitmap }) => bitmap.close());
      pending.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  return {
    images, loading, error, load,
    edit: (next: SelectedImage[]) => {
      if (!pending.current) { update(next); setError(""); }
    },
  };
}

export async function samples() {
  return [await loadSample(), await loadSample(true)];
}
