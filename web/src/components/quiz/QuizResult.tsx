// ============================================================
// Navisha Learn — Quiz Result
// ============================================================

"use client";

import Link from "next/link";
import type { QuizResult as Result } from "@/types";
import { useT } from "@/store/uiStore";
import MarkdownRenderer from "@/components/shared/DynamicMarkdown";
import Button from "@/components/shared/Button";

interface QuizResultProps {
  result: Result;
}

export default function QuizResult({ result }: QuizResultProps) {
  const t = useT();
  const pct = result.total_questions > 0 ? Math.round((result.correct / result.total_questions) * 100) : 0;
  const grade = pct >= 80 ? "excellent" : pct >= 60 ? "good" : pct >= 40 ? "fair" : "poor";
  const gradeColor = {
    excellent: "from-success to-[#059669]",
    good: "from-primary to-[#8B5CF6]",
    fair: "from-warning to-[#D97706]",
    poor: "from-danger to-[#DC2626]",
  }[grade];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Score hero */}
      <div className="glass-elev animate-scale-in relative overflow-hidden rounded-3xl border border-border p-8 text-center shadow-[0_12px_32px_rgba(15,23,42,0.08)]">
        <div className={`mx-auto mb-4 grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br ${gradeColor} shadow-lg`}>
          <div>
            <p className="text-3xl font-extrabold text-white">{pct}%</p>
            <p className="text-xs font-semibold text-white/80">{result.correct}/{result.total_questions}</p>
          </div>
        </div>
        <p className="text-sm font-semibold text-foreground-muted">{t.quizPage.finalScore}</p>
        <p className="mt-1 text-2xl font-extrabold text-foreground">
          {result.score.toFixed(1)} {t.quizPage.points}
        </p>
        <p className="mt-1 text-sm text-foreground-secondary">
          {result.answered} {t.quizPage.answered}
        </p>
        <div className="mx-auto mt-5 h-2 w-56 overflow-hidden rounded-full bg-muted">
          <div className={`h-full rounded-full bg-gradient-to-r ${gradeColor} transition-all duration-700`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Per-question */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">{t.quizPage.answerDetail}</h2>
        {result.answers.map((item, idx) => (
          <div key={item.question_index ?? idx} className="glass overflow-hidden rounded-2xl border border-border shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="flex items-start justify-between gap-3 border-b border-border bg-muted px-5 py-4">
              <p className="text-sm font-semibold text-foreground">{idx + 1}. {item.question}</p>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${item.is_correct ? "bg-success text-on-success" : "bg-danger text-on-danger"}`}>
                {item.is_correct ? t.quizPage.correctBadge : t.quizPage.incorrectBadge}
              </span>
            </div>
            <div className="px-5 py-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">{t.quizPage.yourAnswerLabel}</p>
              <p className="whitespace-pre-wrap text-sm text-foreground-secondary">{item.user_answer}</p>
            </div>
            <div className="bg-subtle px-5 py-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-foreground-secondary">{t.quizPage.feedbackLabel}</p>
              <div className="prose-sm prose max-w-none dark:prose-invert">
                <MarkdownRenderer source={item.feedback} />
              </div>
            </div>
            {item.explanation && (
              <div className="border-t border-border px-5 py-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-info">{t.quizPage.explanationLabel}</p>
                <div className="prose-sm prose max-w-none dark:prose-invert">
                  <MarkdownRenderer source={item.explanation} />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href="/quiz" variant="secondary">
          {t.quizPage.tryAgain}
        </Button>
        <Button href="/chapters" variant="primary">
          {t.quizPage.continueLearning}
        </Button>
      </div>
    </div>
  );
}
