// ============================================================
// Navisha Learn — Shared Button Component
// ============================================================

import React from "react";
import Link from "next/link";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  ariaLabel?: string;
};

const baseStyles =
  "focus-ring inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-all";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-primary to-[#8B5CF6] text-white shadow-[0_8px_24px_rgba(99,102,241,0.30)] hover:scale-[1.02] hover:shadow-[0_12px_32px_rgba(99,102,241,0.40)]",
  secondary:
    "border border-border bg-surface text-foreground-secondary hover:bg-muted hover:text-foreground",
  danger:
    "border border-danger/30 bg-transparent text-danger hover:bg-danger/10",
  ghost:
    "bg-transparent text-foreground-secondary hover:bg-muted hover:text-foreground",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export default function Button({
  variant = "primary",
  size = "md",
  href,
  className = "",
  children,
  onClick,
  type = "button",
  disabled = false,
  ariaLabel,
}: ButtonProps) {
  const composedClassName =
    `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`.trim();

  if (href) {
    return (
      <Link
        href={href}
        className={composedClassName}
        aria-label={ariaLabel}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      className={composedClassName}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}
