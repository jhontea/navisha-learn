// ============================================================
// Navisha Learn — Type Definitions
// ============================================================

// --- Chapter Types ---

export interface ChapterMeta {
  id: string;
  title: string;
  slug: string;
  order_num: number; // matches backend JSON field "order_num"
  folder_name: string;
  book: string; // book slug, e.g. "alex-xu" | "ddia"
}

export interface Heading {
  level: 1 | 2 | 3;
  text: string;
  slug: string;
}

export interface ChapterContent {
  id: string;
  title: string;
  slug: string;
  order_num: number; // matches backend JSON field "order_num"
  folder_name: string;
  book: string;
  content: string;   // backend returns "content" (markdown text)
}

export interface ChapterProgress {
  total_chapters: number;
  completed_chapters: number;
  progress_percentage: number;
  completed_ids: string[];
  last_accessed_chapter_id: string | null;
}

// --- Quiz Types ---

export type Difficulty = "basic" | "intermediate" | "advanced";

export interface QuizConfig {
  chapter_id: string;
  difficulty: Difficulty;
  count?: number;
  language?: "id" | "en"; // language for LLM-generated questions, feedback, explanation
}

// Matches backend models.QuizQuestion: {index, question}
export interface QuizQuestion {
  index: number;
  question: string; // backend uses "question", not "text"
}

export interface Feedback {
  is_correct: boolean;
  feedback: string;
  explanation: string;
}

export interface QuizAnswerResult {
  id: number;
  session_id: string;
  question_index: number;
  question: string;
  user_answer: string;
  is_correct: boolean;
  feedback: string;
  explanation: string;
}

export interface QuizResult {
  session_id: string;
  chapter_id: string;
  chapter_slug: string;
  difficulty: string;
  total_questions: number;
  answered: number;
  correct: number;
  score: number;
  created_at: string;
  answers: QuizAnswerResult[];
}

export interface QuizHistoryItem {
  session_id: string;
  chapter_id: string;
  chapter_title: string;
  difficulty: string;
  total_questions: number;
  answered: number;
  correct: number;
  score: number;
  created_at: string;
}

// --- Correction Types ---

export interface GrammarItem {
  issue: string;
  original: string;
  corrected: string;
  rule: string;
  position: number;
}

export interface VocabTip {
  original: string;
  suggestion: string;
  reason: string;
  example: string;
}

export interface CorrectionResult {
  original: string;
  corrected: string;
  grammar_analysis: GrammarItem[];
  vocabulary_tips: VocabTip[];
  overall_score: number;
  summary: string;
  detailed_explanation: string;
  difficulty_level: string;
  estimated_cefr: string;
}

export interface CorrectionHistoryItem {
  id: number;
  original: string;
  corrected: string;
  overall_score: number;
  difficulty: string;
  language: string;
  created_at: string;
  details?: CorrectionResult | null;
}

// --- UI Types ---

export type ToastType = "success" | "error" | "warning" | "info";

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
}
