// ============================================================
// Navisha Learn — Root Layout
// ============================================================

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { NetworkBanner } from "@/hooks/useNetworkStatus";
import { LanguageInitializer } from "@/components/shared/LanguageInitializer";
import AuthInitializer from "@/components/shared/AuthInitializer";
import ToastContainer from "@/components/shared/ToastContainer";

export const metadata: Metadata = {
  title: "Navisha Learn — System Design Learning Platform",
  description:
    "Platform pembelajaran interaktif untuk menguasai System Design melalui berbagai chapter + kuis adaptif berbasis AI.",
  keywords: ["system design", "learning", "quiz", "interview prep", "LLM"],
};

export const viewport: Viewport = {
  themeColor: "#6366F1",
  width: "device-width",
  initialScale: 1,
};

// Anti-FOUC: set .dark class before React hydrates using navisha_theme key
const themeScript = `
(function() {
  try {
    var t = localStorage.getItem('navisha_theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch(e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <AuthInitializer />
        <LanguageInitializer />
        <NetworkBanner />
        <ErrorBoundary>{children}</ErrorBoundary>
        <ToastContainer />
      </body>
    </html>
  );
}
