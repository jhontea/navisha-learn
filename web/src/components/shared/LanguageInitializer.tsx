// ============================================================
// Navisha Learn — Language + Theme Initializer
// ============================================================

"use client";

import { useEffect } from "react";
import { initApp } from "@/store/uiStore";

// Runs once on client mount to restore language and theme preferences
// from localStorage before the first paint (avoids flash of wrong theme).
export function LanguageInitializer() {
  useEffect(() => {
    initApp();
  }, []);
  return null;
}
