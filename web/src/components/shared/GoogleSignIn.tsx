// ============================================================
// Navisha Learn — User Info (Sidebar)
// Shows user name + logout button when logged in.
// Hidden when not logged in (sign-in is on landing page).
// ============================================================

"use client";

import { useAuthStore } from "@/store/authStore";

export default function UserInfo() {
  const { user, isLoading, logout } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-foreground truncate max-w-[120px]">
        {user.name}
      </span>
      <button
        onClick={logout}
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-muted"
      >
        Logout
      </button>
    </div>
  );
}
