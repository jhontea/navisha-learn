// ============================================================
// Navisha Learn — Correction Result Component
// Updated: Better light/dark contrast using design system tokens
// ============================================================

"use client";

import { useState, memo } from "react";
import MarkdownRenderer from "@/components/shared/DynamicMarkdown";
import type { CorrectionResult as CorrectionResultType } from "@/types";
import { useT } from "@/store/uiStore";

interface CorrectionResultProps {
  result: CorrectionResultType;
  onTryAnother: () => void;
}

function getScoreColor(score: number): string {
  if (score < 40) return "text-danger";
  if (score < 70) return "text-warning";
  return "text-success";
}

function getScoreRingColor(score: number): string {
  if (score < 40) return "stroke-danger";
  if (score < 70) return "stroke-warning";
  return "stroke-success";
}

function getScoreBgColor(score: number): string {
  if (score < 40)
    return "bg-danger/10 dark:bg-danger/20 ring-1 ring-danger/20 dark:ring-danger/30";
  if (score < 70)
    return "bg-warning/10 dark:bg-warning/20 ring-1 ring-warning/20 dark:ring-warning/30";
  return "bg-success/10 dark:bg-success/20 ring-1 ring-success/20 dark:ring-success/30";
}

function getCEFRColor(cefr: string): string {
  if (cefr.startsWith("A"))
    return "bg-info/10 text-info ring-1 ring-info/20 dark:bg-info/20 dark:text-info dark:ring-info/30";
  if (cefr.startsWith("B"))
    return "bg-[var(--accent-2)]/10 text-[var(--accent-2)] ring-1 ring-[var(--accent-2)]/20 dark:bg-[var(--accent-2)]/20 dark:text-[var(--accent-2)] dark:ring-[var(--accent-2)]/30";
  return "bg-success/10 text-success ring-1 ring-success/20 dark:bg-success/20 dark:text-success dark:ring-success/30";
}

function getDifficultyColor(level: string): string {
  const lower = level.toLowerCase();
  if (
    lower.includes("dasar") ||
    lower.includes("basic") ||
    lower.includes("beginner")
  )
    return "bg-success/10 text-success ring-1 ring-success/20 dark:bg-success/20 dark:text-success dark:ring-success/30";
  if (lower.includes("menengah") || lower.includes("intermediate"))
    return "bg-warning/10 text-warning ring-1 ring-warning/20 dark:bg-warning/20 dark:text-warning dark:ring-warning/30";
  return "bg-danger/10 text-danger ring-1 ring-danger/20 dark:bg-danger/20 dark:text-danger dark:ring-danger/30";
}

function ScoreCircle({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (score / 100) * circumference;
  const colorClass = getScoreColor(score);
  const ringColor = getScoreRingColor(score);

  return (
    <div className="relative flex items-center justify-center">
      <svg className="h-32 w-32 -rotate-90" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          className="text-muted"
        />
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className={ringColor}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1s ease-in-out" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-3xl font-extrabold ${colorClass}`}>
          {score}
        </span>
        <span className="text-[10px] font-medium text-foreground-muted">
          /100
        </span>
      </div>
    </div>
  );
}

function GrammarCard({
  item,
  index,
}: {
  item: CorrectionResultType["grammar_analysis"][0];
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();

  return (
    <div
      className="animate-fade-in-up rounded-xl border border-border bg-surface-elev p-4 transition-all hover:shadow-md"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-soft text-xs font-bold text-primary-strong dark:text-primary">
            {index + 1}
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {item.issue}
            </p>
            <p className="mt-0.5 text-xs text-foreground-muted">
              <span className="text-danger/80 dark:text-danger/90 line-through">
                {item.original}
              </span>
              <span className="mx-1 text-foreground-muted">→</span>
              <span className="text-success/80 dark:text-success/90 font-medium">
                {item.corrected}
              </span>
            </p>
          </div>
        </div>
        <svg
          className={`h-5 w-5 text-foreground-muted transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger ring-1 ring-danger/20 dark:bg-danger/20 dark:text-danger dark:ring-danger/30">
              <span className="line-through">{item.original}</span>
            </span>
            <svg
              className="h-4 w-4 text-foreground-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 7l5 5-5 5"
              />
            </svg>
            <span className="inline-flex items-center gap-1 rounded-lg bg-success/10 px-3 py-1.5 text-xs font-medium text-success ring-1 ring-success/20 dark:bg-success/20 dark:text-success dark:ring-success/30">
              {item.corrected}
            </span>
          </div>
          <div className="rounded-lg bg-muted p-3">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              {t.correctionPage.rule}
            </p>
            <p className="text-sm text-foreground-secondary">{item.rule}</p>
          </div>
          <p className="text-xs text-foreground-muted">
            {t.correctionPage.position}: {item.position}
          </p>
        </div>
      )}
    </div>
  );
}

function VocabCard({
  tip,
  index,
}: {
  tip: CorrectionResultType["vocabulary_tips"][0];
  index: number;
}) {
  const t = useT();
  return (
    <div
      className="animate-fade-in-up rounded-xl border border-border bg-surface-elev p-4 transition-all hover:shadow-md"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center rounded-lg bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger line-through ring-1 ring-danger/20 dark:bg-danger/20 dark:text-danger dark:ring-danger/30">
          {tip.original}
        </span>
        <svg
          className="h-4 w-4 text-foreground-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13 7l5 5-5 5"
          />
        </svg>
        <span className="inline-flex items-center rounded-lg bg-success/10 px-2.5 py-1 text-xs font-medium text-success ring-1 ring-success/20 dark:bg-success/20 dark:text-success dark:ring-success/30">
          {tip.suggestion}
        </span>
      </div>
      <p className="mt-2.5 text-sm text-foreground-secondary">{tip.reason}</p>
      <div className="mt-2.5 rounded-lg bg-muted p-3">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
          {t.correctionPage.example}
        </p>
        <p className="text-sm italic text-foreground-secondary">
          &ldquo;{tip.example}&rdquo;
        </p>
      </div>
    </div>
  );
}

function CorrectionResultInner({ result, onTryAnother }: CorrectionResultProps) {
  const t = useT();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Score Card */}
      <div
        className={`animate-fade-in-up rounded-2xl border border-border p-6 shadow-sm ${getScoreBgColor(result.overall_score)}`}
      >
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <ScoreCircle score={result.overall_score} />
          <div className="flex-1 space-y-3 text-center sm:text-left">
            <h2 className="text-lg font-bold text-foreground">
              {t.correctionPage.score}
            </h2>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${getCEFRColor(result.estimated_cefr)}`}
              >
                {result.estimated_cefr}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${getDifficultyColor(result.difficulty_level)}`}
              >
                {result.difficulty_level}
              </span>
            </div>
            <p className="text-sm text-foreground-secondary">{result.summary}</p>
          </div>
        </div>
      </div>

      {/* Corrected Text */}
      <div
        className="animate-fade-in-up rounded-2xl border border-border bg-surface-elev p-6 shadow-sm"
        style={{ animationDelay: "80ms" }}
      >
        <h3 className="mb-4 text-base font-bold text-foreground">
          {t.correctionPage.correctedText}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              {t.correctionPage.originalText}
            </p>
            <div className="rounded-xl bg-danger/8 p-4 text-sm leading-relaxed text-foreground-secondary ring-1 ring-danger/15 dark:bg-danger/12 dark:text-foreground-secondary dark:ring-danger/25">
              {result.original}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              {t.correctionPage.correctedText}
            </p>
            <div className="rounded-xl bg-success/8 p-4 text-sm leading-relaxed text-foreground ring-1 ring-success/15 dark:bg-success/12 dark:text-foreground dark:ring-success/25">
              {result.corrected}
            </div>
          </div>
        </div>
      </div>

      {/* Grammar Analysis */}
      <div
        className="animate-fade-in-up rounded-2xl border border-border bg-surface-elev p-6 shadow-sm"
        style={{ animationDelay: "160ms" }}
      >
        <h3 className="mb-4 text-base font-bold text-foreground">
          {t.correctionPage.grammarAnalysis}
        </h3>
        {result.grammar_analysis.length === 0 ? (
          <p className="text-sm text-foreground-muted">
            {t.correctionPage.noIssues}
          </p>
        ) : (
          <div className="space-y-3">
            {result.grammar_analysis.map((item, i) => (
              <GrammarCard key={i} item={item} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Vocabulary Suggestions */}
      <div
        className="animate-fade-in-up rounded-2xl border border-border bg-surface-elev p-6 shadow-sm"
        style={{ animationDelay: "240ms" }}
      >
        <h3 className="mb-4 text-base font-bold text-foreground">
          {t.correctionPage.vocabSuggestions}
        </h3>
        {result.vocabulary_tips.length === 0 ? (
          <p className="text-sm text-foreground-muted">
            {t.correctionPage.noVocabTips}
          </p>
        ) : (
          <div className="space-y-3">
            {result.vocabulary_tips.map((tip, i) => (
              <VocabCard key={i} tip={tip} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Detailed Explanation */}
      <div
        className="animate-fade-in-up rounded-2xl border border-border bg-surface-elev p-6 shadow-sm"
        style={{ animationDelay: "320ms" }}
      >
        <h3 className="mb-4 text-base font-bold text-foreground">
          {t.correctionPage.detailedExplanation}
        </h3>
        <MarkdownRenderer source={result.detailed_explanation} />
      </div>

      {/* Try Another */}
      <div
        className="animate-fade-in-up flex justify-center pb-8"
        style={{ animationDelay: "400ms" }}
      >
        <button
          type="button"
          onClick={onTryAnother}
          className="focus-ring inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-[var(--accent-2)] px-7 py-3.5 text-sm font-bold text-on-primary shadow-[var(--shadow-primary)] transition-all hover:scale-[1.03] hover:shadow-[0_12px_32px_rgba(99,102,241,0.45)]"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          {t.correctionPage.tryAnother}
        </button>
      </div>
    </div>
  );
}

const CorrectionResult = memo(CorrectionResultInner);
CorrectionResult.displayName = "CorrectionResult";
export default CorrectionResult;
