"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { Button } from "@/components/ui/Button";

export default function ThemeToggle() {
  const [mode, setMode] = useState<"light" | "dark">("light");

  useEffect(() => {
    // The layout applies the saved theme before painting. If React has to rebuild the page, that is undone, so apply it again.
    const savedMode = Cookies.get("theme") === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-mode", savedMode);
    setMode(savedMode);
  }, []);

  const toggleTheme = () => {
    const newMode = mode === "dark" ? "light" : "dark";
    Cookies.set("theme", newMode, { expires: 365, sameSite: "strict" });
    document.documentElement.setAttribute("data-mode", newMode);
    setMode(newMode);
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={toggleTheme}
      aria-pressed={mode === "dark"}
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {mode === "dark" ? "Light" : "Dark"}
    </Button>
  );
}
