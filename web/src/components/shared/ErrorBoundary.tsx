// ============================================================
// Navisha Learn — Error Boundary
// ============================================================

"use client";

import { Component, ReactNode, ErrorInfo } from "react";
import { useUIStore } from "@/store/uiStore";

interface Props { children: ReactNode; fallback?: ReactNode }
interface State { hasError: boolean; error: Error | null }

function ErrorFallback({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const t = useUIStore((s) => s.t);
  return (
    <div className="glass-elev flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-danger/20 p-8 text-center shadow-[0_8px_24px_rgba(15,23,42,0.08)]">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-danger/10 text-danger">
        <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M4.93 19.07A10 10 0 1 1 19.07 4.93 10 10 0 0 1 4.93 19.07Z" />
        </svg>
      </div>
      <h2 className="mt-5 text-xl font-bold text-foreground">{t.errors.somethingWrong}</h2>
      <p className="mt-2 max-w-md text-foreground-secondary">
        {error?.message ?? t.errors.unexpected}
      </p>
      <button
        onClick={onRetry}
        className="focus-ring mt-6 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-all hover:bg-primary-strong hover:shadow-[0_8px_24px_rgba(99,102,241,0.30)]"
      >
        {t.errors.retry}
      </button>
    </div>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary:", error, info);
  }
  componentDidUpdate(prev: Props) {
    if (prev.children !== this.props.children && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }
  handleRetry = () => this.setState({ hasError: false, error: null });

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <ErrorFallback error={this.state.error} onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}
