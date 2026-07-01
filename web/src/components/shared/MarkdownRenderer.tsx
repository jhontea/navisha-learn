// ============================================================
// Navisha Learn — Markdown Renderer
// ============================================================

"use client";

import { memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import type { Components } from "react-markdown";
import { toHeadingSlug } from "@/lib/slugUtils";

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in node) {
    const el = node as React.ReactElement<{ children?: React.ReactNode }>;
    return extractText(el.props.children);
  }
  return "";
}

const codeComponent: Components["code"] = function code({ className, children, ...props }) {
  const match = /language-(\w+)/.exec(className || "");
  if (!match) {
    return (
      <code className="rounded-md bg-muted px-1.5 py-0.5 text-sm font-semibold" {...props}>
        {children}
      </code>
    );
  }
  return (
    <div className="relative">
      <div className="absolute right-3 top-3 rounded-md bg-border-strong px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
        {match[1]}
      </div>
      <pre className="overflow-x-auto rounded-xl bg-muted p-4 text-sm text-foreground">
        <code className={className} {...props}>{String(children).trim()}</code>
      </pre>
    </div>
  );
};

interface MarkdownRendererProps { source: string }

function MarkdownRendererInner({ source }: MarkdownRendererProps) {
  const remarkPlugins = useMemo(() => [remarkGfm], []);
  const rehypePlugins = useMemo(
    () => [
      [rehypeSanitize, {
        ...defaultSchema,
        // Default clobberPrefix is "user-content-" which rewrites id="foo"
        // to id="user-content-foo", breaking getElementById in the TOC.
        // Content comes from a trusted backend so no prefix needed.
        clobberPrefix: "",
        attributes: {
          ...defaultSchema.attributes,
          // h2 has an explicit entry [["className","sr-only"]] that overrides
          // the wildcard * (which includes "id"), stripping id from h2 elements.
          h1: [...(defaultSchema.attributes?.h1 ?? []), "id"],
          h2: [...(defaultSchema.attributes?.h2 ?? []), "id"],
          h3: [...(defaultSchema.attributes?.h3 ?? []), "id"],
        },
      }],
      [rehypeHighlight, { detect: true }],
    ] as Parameters<typeof ReactMarkdown>[0]["rehypePlugins"],
    []
  );

  // Each render gets a fresh counter so heading ids always match
  // what parseHeadings() computed server-side for the TOC.
  const components: Components = useMemo(() => {
    const makeHeading = (level: 1 | 2 | 3) => {
      const Tag = `h${level}` as "h1" | "h2" | "h3";
      return function HeadingComponent({ children, ...props }: React.ComponentPropsWithoutRef<typeof Tag>) {
        const id = toHeadingSlug(extractText(children));
        return <Tag {...props} id={id}>{children}</Tag>;
      };
    };
    return {
      h1: makeHeading(1),
      h2: makeHeading(2),
      h3: makeHeading(3),
      code: codeComponent,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  return (
    <article className="prose max-w-none prose-headings:scroll-mt-[11rem] prose-a:font-semibold prose-a:text-primary hover:prose-a:underline prose-pre:p-0">
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
        {source}
      </ReactMarkdown>
    </article>
  );
}

const MarkdownRenderer = memo(MarkdownRendererInner);
MarkdownRenderer.displayName = "MarkdownRenderer";
export default MarkdownRenderer;
