// ============================================================
// Navisha Learn — Chapter Reader Page
// ============================================================

import { chaptersApi, ApiError } from "@/lib/api";
import ChapterReader from "@/components/chapters/ChapterReader";
import Header from "@/components/shared/Header";
import Sidebar from "@/components/shared/Sidebar";
import ChapterErrorView from "@/components/chapters/ChapterErrorView";
import { notFound } from "next/navigation";
import { toHeadingSlug } from "@/lib/slugUtils";
import type { ChapterContent, Heading } from "@/types";

interface ChapterPageProps {
  params: Promise<{ slug: string }>;
}

function parseHeadings(markdown: string): Heading[] {
  const headings: Heading[] = [];
  const lines = markdown.split("\n");
  let inCodeFence = false;
  for (const line of lines) {
    if (line.trimStart().startsWith("\`\`\`")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    const match = line.match(/^\s*(#{1,3})\s+(.+?)\s*$/);
    if (match) {
      const level = match[1].length as 1 | 2 | 3;
      const text = match[2].trim();
      if (text) {
        headings.push({ level, text, slug: toHeadingSlug(text) });
      }
    }
  }
  return headings;
}

export default async function ChapterPage({ params }: ChapterPageProps) {
  const { slug } = await params;

  let chapter: ChapterContent;
  try {
    const response = await chaptersApi.get(slug);
    chapter = response.data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      notFound();
    }
    const message = err instanceof Error ? err.message : "An unexpected error occurred";
    return <ChapterErrorView message={message} />;
  }

  const markdown = chapter.content ?? "";
  const headings = parseHeadings(markdown);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <Header />
        <ChapterReader
          slug={slug}
          markdown={markdown}
          headings={headings}
          title={chapter.title}
          orderNum={chapter.order_num}
          folderName={chapter.folder_name}
        />
      </div>
    </div>
  );
}
