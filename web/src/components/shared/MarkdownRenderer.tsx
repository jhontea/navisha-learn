// ============================================================
// Navisha Learn — Markdown Renderer
// ============================================================

"use client";

import { memo, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import type { Components } from "react-markdown";
import { toHeadingSlug } from "@/lib/slugUtils";
import { baseURL } from "@/lib/api";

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

interface MarkdownRendererProps { source: string; slug?: string }

function MarkdownRendererInner({ source, slug }: MarkdownRendererProps) {
  // Rewrite relative image paths to the backend image endpoint
  const processed = useMemo(() => {
    if (!slug) return source;
    // 1. Rewrite relative image paths to the backend image endpoint
    let s = source.replace(
      /src=["']\.\/images\/+([^"']+)["']/g,
      `src="${baseURL}/api/v1/chapters/${slug}/images/$1"`
    );
    // 2. Strip hardcoded width/height attributes from <img> tags —
    //    the custom img component enforces responsive sizing.
    s = s.replace(/(<img\s[^>]*?)\s+width="[^"]*"/gi, "$1");
    s = s.replace(/(<img\s[^>]*?)\s+height="[^"]*"/gi, "$1");
    // 3. Strip <div style="margin-left:...">...</div> wrappers around images —
    //    breaks layout on small screens.
    s = s.replace(/<div\s+style="margin-left:[^"]*">\s*\n?\s*(<img[^>]*\/>)[\s\S]*?<\/div>/gi, "$1");
    return s;
  }, [source, slug]);

  const remarkPlugins = useMemo(() => [remarkGfm], []);

  // rehype-sanitize defaultSchema already allows <img> with src/alt.
  // We add "style" for the <img> tags wrapped in <div style="..."> from source markdown.
  const rehypePlugins = useMemo(
    () => [
      rehypeRaw,
      [rehypeSanitize, {
        ...defaultSchema,
        // Default clobberPrefix is "user-content-" which rewrites id="foo"
        // to id="user-content-foo", breaking getElementById in the TOC.
        clobberPrefix: "",
        attributes: {
          ...defaultSchema.attributes,
          h1: [...(defaultSchema.attributes?.h1 ?? []), "id"],
          h2: [...(defaultSchema.attributes?.h2 ?? []), "id"],
          h3: [...(defaultSchema.attributes?.h3 ?? []), "id"],
          div: [...(defaultSchema.attributes?.div ?? []), "style"],
          img: [...(defaultSchema.attributes?.img ?? []), "style"],
        },
      }],
      [rehypeHighlight, { detect: true }],
    ] as Parameters<typeof ReactMarkdown>[0]["rehypePlugins"],
    []
  );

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
      // Override img to force responsive sizing — strip hardcoded width attrs.
      img: ({ width: _width, style: _s, ...props }) => (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        <img
          {...props}
          width={undefined}
          style={{ maxWidth: "100%", height: "auto", ...(_s as React.CSSProperties) }}
        />
      ),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  return (
    <article className="prose max-w-none prose-headings:scroll-mt-[11rem] prose-a:font-semibold prose-a:text-primary hover:prose-a:underline prose-pre:p-0">
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
        {processed}
      </ReactMarkdown>
    </article>
  );
}

const MarkdownRenderer = memo(MarkdownRendererInner);
MarkdownRenderer.displayName = "MarkdownRenderer";
export default MarkdownRenderer;
