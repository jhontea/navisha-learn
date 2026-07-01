"use client";

import dynamic from "next/dynamic";

const MarkdownRenderer = dynamic(() => import("@/components/shared/MarkdownRenderer"), {
  ssr: false,
  loading: () => <div className="h-20 animate-pulse rounded-xl bg-muted" />,
});

export default MarkdownRenderer;
