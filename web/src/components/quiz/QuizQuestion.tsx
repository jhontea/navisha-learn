// ============================================================
// Navisha Learn — Quiz Question
// ============================================================

"use client";

import type { QuizQuestion as Question } from "@/types";
import { useT } from "@/store/uiStore";

interface QuizQuestionProps {
  question: Question;
  index: number;
  total: number;
}

export default function QuizQuestion({ question, index, total }: QuizQuestionProps) {
  const t = useT();
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary-strong">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-primary text-[10px] text-white">{index + 1}</span>
          {t.quizPage.question} {index + 1} {t.quizPage.of} {total}
        </span>
      </div>
      <div className="glass rounded-2xl border border-border p-6 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <p className="text-base leading-relaxed text-foreground">{question.question}</p>
      </div>
    </div>
  );
}
