// ============================================================
// Navisha Learn — RequireAuth
// Thin wrapper that delegates to DashboardLayout.
// DashboardLayout now handles auth redirect internally.
// ============================================================

"use client";

import DashboardLayout from "@/components/shared/DashboardLayout";

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
