"use client";

import RouteErrorPage from "@/components/shared/RouteErrorPage";

export default function HistoryError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorPage error={error} reset={reset} variant="danger" />;
}
