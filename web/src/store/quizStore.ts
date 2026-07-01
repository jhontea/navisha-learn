// ============================================================
// Navisha Learn — Quiz Store (Zustand) with sessionStorage persistence
// ============================================================

import { create } from "zustand";
import type { QuizConfig, QuizQuestion, Feedback } from "@/types";
import { quizApi } from "@/lib/api";

export type QuizPhase =
  | "setup"
  | "starting"
  | "answering"
  | "submitting"
  | "completing"
  | "done";

interface QuizState {
  phase: QuizPhase;
  sessionId: string | null;
  config: QuizConfig;
  currentIndex: number;
  questions: QuizQuestion[];
  answers: Record<number, string>;
  feedbacks: Record<number, Feedback>;
  isSubmitting: boolean;
  isComplete: boolean;
  error: string | null;
  submitError: string | null;

  // Actions
  startQuiz: (config: QuizConfig) => Promise<void>;
  submitAnswer: (answer: string) => Promise<void>;
  setAnswer: (index: number, text: string) => void;
  goToNext: () => void;
  goToPrevious: () => void;
  resetQuiz: () => void;
  replaceQuestion: (index: number, newText: string) => void;
  restoreState: (data: {
    phase: QuizPhase;
    sessionId: string | null;
    config: QuizConfig;
    currentIndex: number;
    questions: QuizQuestion[];
    answers: Record<number, string>;
    feedbacks: Record<number, Feedback>;
    isComplete: boolean;
  }) => void;
}

const defaultConfig: QuizConfig = {
  chapter_id: "",
  difficulty: "basic",
  count: 5,
};

// --- sessionStorage helpers ---
const STORAGE_KEY = "navisha_quiz_state";
const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

function persistState(state: Partial<QuizState>) {
  try {
    const toStore = {
      phase: state.phase,
      sessionId: state.sessionId,
      config: state.config,
      currentIndex: state.currentIndex,
      questions: state.questions,
      answers: state.answers,
      feedbacks: state.feedbacks,
      isComplete: state.isComplete,
      timestamp: Date.now(),
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
  } catch {
    // storage full — ignore
  }
}

// Debounced persist to avoid sessionStorage I/O on every keystroke
let _persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist() {
  if (_persistTimer) clearTimeout(_persistTimer);
  _persistTimer = setTimeout(() => {
    _persistTimer = null;
    persistState(useQuizStore.getState());
  }, 300);
}

export const useQuizStore = create<QuizState>((set, get) => ({
  phase: "setup",
  sessionId: null,
  config: defaultConfig,
  currentIndex: 0,
  questions: [],
  answers: {},
  feedbacks: {},
  isSubmitting: false,
  isComplete: false,
  error: null,
  submitError: null,

  startQuiz: async (config: QuizConfig) => {
    set({ phase: "starting", error: null, submitError: null, config });
    try {
      const response = await quizApi.start(config);
      const sessionId = response.data.session_id;
      const questions = response.data.questions;
      const newState = {
        sessionId,
        questions,
        currentIndex: 0,
        phase: "answering" as QuizPhase,
        answers: {},
        feedbacks: {},
        isComplete: false,
      };
      set(newState);
      persistState(get());
    } catch (err) {
      set({
        phase: "setup",
        error: err instanceof Error ? err.message : "QUIZ_FAILED_START",
      });
    }
  },

  submitAnswer: async (answer: string) => {
    // Capture state at call time to prevent race condition where user
    // navigates (changes currentIndex) before API response arrives.
    const state = get();
    if (!state.sessionId || state.isSubmitting) return;

    const capturedIndex = state.currentIndex;
    const questionText = state.questions[capturedIndex]?.question ?? "";

    set({ phase: "submitting", isSubmitting: true, submitError: null });
    try {
      const response = await quizApi.submitAnswer(state.sessionId, capturedIndex, questionText, answer);
      const feedback = response.data;
      // Re-read state to get latest values (other state may have changed)
      const latest = get();
      const newAnswers = { ...latest.answers, [capturedIndex]: answer };
      const newFeedbacks = { ...latest.feedbacks, [capturedIndex]: feedback };

      if (capturedIndex >= latest.questions.length - 1) {
        const newState = {
          phase: "completing" as QuizPhase,
          answers: newAnswers,
          feedbacks: newFeedbacks,
          isSubmitting: false,
          isComplete: true,
        };
        set(newState);
        // Clear storage on complete — do NOT call persistState after removal
        try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      } else {
        const newState = {
          currentIndex: capturedIndex + 1,
          phase: "answering" as QuizPhase,
          answers: newAnswers,
          feedbacks: newFeedbacks,
          isSubmitting: false,
        };
        set(newState);
        persistState(get());
      }
    } catch (err) {
      set({
        phase: "answering",
        isSubmitting: false,
        submitError:
          err instanceof Error ? err.message : "QUIZ_FAILED_SUBMIT",
      });
    }
  },

  setAnswer: (index: number, text: string) => {
    set({ answers: { ...get().answers, [index]: text } });
    schedulePersist();
  },

  replaceQuestion: (index: number, newText: string) => {
    // Use array position (index) rather than q.index to correctly target the question
    const updated = get().questions.map((q, i) =>
      i === index ? { ...q, question: newText } : q
    );
    set({ questions: updated });
    persistState(get());
  },

  goToNext: () => {
    const { currentIndex, questions, answers } = get();
    // Guard: can only advance if current question has been answered
    if (currentIndex < questions.length - 1 && answers[currentIndex] !== undefined) {
      set({ currentIndex: currentIndex + 1, phase: "answering" });
      persistState(get());
    }
  },

  goToPrevious: () => {
    const { currentIndex } = get();
    if (currentIndex > 0) {
      set({ currentIndex: currentIndex - 1, phase: "answering" });
      persistState(get());
    }
  },

  resetQuiz: () => {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    set({
      phase: "setup",
      sessionId: null,
      config: defaultConfig,
      currentIndex: 0,
      questions: [],
      answers: {},
      feedbacks: {},
      isSubmitting: false,
      isComplete: false,
      error: null,
      submitError: null,
    });
  },

  restoreState: (data) => {
    set({
      phase: data.phase,
      sessionId: data.sessionId,
      config: data.config,
      currentIndex: data.currentIndex,
      questions: data.questions,
      answers: data.answers,
      feedbacks: data.feedbacks,
      isComplete: data.isComplete,
      isSubmitting: false,
      error: null,
      submitError: null,
    });
  },
}));

// --- Client-side hydration ---
// Call this once in the quiz page component to restore from sessionStorage
export function restoreQuizState() {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.timestamp > MAX_AGE_MS) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }

    if (parsed.phase !== "setup" && parsed.phase !== "done" && parsed.questions?.length > 0) {
      useQuizStore.getState().restoreState(parsed);
    }
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

// Flush any pending debounced persist — call before navigating away from quiz page
export function flushPersist() {
  if (_persistTimer) {
    clearTimeout(_persistTimer);
    _persistTimer = null;
    persistState(useQuizStore.getState());
  }
}
