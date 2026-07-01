"use client";

import RouteErrorPage from "@/components/shared/RouteErrorPage";

export default function CorrectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorPage error={error} reset={reset} variant="danger" />;
}
