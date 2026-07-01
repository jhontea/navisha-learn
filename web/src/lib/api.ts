// ============================================================
// Navisha Learn — API Client
// ============================================================

import type {
  ChapterMeta,
  ChapterContent,
  ChapterProgress,
  QuizConfig,
  QuizQuestion,
  Feedback,
  QuizResult,
  QuizHistoryItem,
  CorrectionResult,
  CorrectionHistoryItem,
} from "@/types";
import { useAuthStore } from "@/store/authStore";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:9200";
const DEFAULT_TIMEOUT_MS = 15_000; // 15 seconds for fast endpoints
const LLM_TIMEOUT_MS = 300_000; // 300s: matches backend 300s middleware timeout
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1_000;

export const baseURL = BASE_URL;

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

// Determines if an error is network-related and worth retrying
// Backend already handles 5xx retries with circuit breaker, so only retry network errors
function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError; // fetch network failures
}

function attachAbortListener(
  controller: AbortController,
  signal?: AbortSignal,
  ref?: { current: (() => void) | null },
) {
  if (!ref || !signal) return;
  const handler = () => controller.abort();
  ref.current = handler;
  signal.addEventListener("abort", handler, { once: true });
}

function removeAbortListener(
  signal?: AbortSignal,
  handler?: (() => void) | null,
) {
  if (signal && handler) {
    signal.removeEventListener("abort", handler);
  }
}

async function request<T>(
  path: string,
  options?: RequestInit & { timeoutMs?: number; signalRef?: { current: (() => void) | null } },
  retryCount = 0,
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const signalRef = options?.signalRef ?? { current: null as (() => void) | null };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // Link external abort signal, with cleanup to prevent leaks/multiple firings on retry
  attachAbortListener(controller, options?.signal ?? undefined, signalRef);

  try {
    const token = useAuthStore.getState().token;
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        ...options?.headers,
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      // Don't retry server errors - backend handles retries with circuit breaker
      throw new ApiError(res.status, body, `API ${res.status}: ${path}`);
    }

    // Handle empty responses (204 No Content)
    if (res.status === 204) {
      return undefined as T;
    }

    return res.json();
  } catch (err) {
    // Only retry network failures (TypeError), not timeouts or server errors
    if (
      retryCount < MAX_RETRIES
      && isNetworkError(err)
      && !(options?.signal?.aborted ?? false)
    ) {
      removeAbortListener(options?.signal ?? undefined, signalRef.current);
      clearTimeout(timeoutId);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (retryCount + 1)));
      return request<T>(path, options, retryCount + 1);
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(408, null, `Request timeout: ${path}`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    removeAbortListener(options?.signal ?? undefined, signalRef.current);
  }
}

export const api = {
  get: <T>(p: string, signal?: AbortSignal, timeoutMs?: number) => {
    const signalRef: { current: (() => void) | null } = { current: null };
    return request<T>(p, { signal, timeoutMs, signalRef });
  },
  post: <T>(p: string, body: unknown, signal?: AbortSignal, timeoutMs?: number) => {
    const signalRef: { current: (() => void) | null } = { current: null };
    return request<T>(p, { method: "POST", body: JSON.stringify(body), signal, timeoutMs, signalRef });
  },
  delete: <T>(p: string, signal?: AbortSignal, timeoutMs?: number) => {
    const signalRef: { current: (() => void) | null } = { current: null };
    return request<T>(p, { method: "DELETE", signal, timeoutMs, signalRef });
  },
};

// --- Chapter API ---

export const chaptersApi = {
  list: () => api.get<{ data: ChapterMeta[] }>("/api/v1/chapters"),
  get: (slug: string) => api.get<{ data: ChapterContent }>(`/api/v1/chapters/${slug}`),
  markComplete: (slug: string, signal?: AbortSignal) =>
    api.post<{ data: unknown }>(`/api/v1/chapters/${slug}/complete`, {}, signal),
  getProgress: () => api.get<{ data: ChapterProgress }>("/api/v1/progress"),
};

// --- Quiz API ---

export const quizApi = {
  start: (config: QuizConfig) =>
    api.post<{ data: { session_id: string; questions: QuizQuestion[] } }>(
      "/api/v1/quiz/start",
      config,
      undefined,
      LLM_TIMEOUT_MS,
    ),
  submitAnswer: (sessionId: string, questionIndex: number, question: string, answer: string) =>
    api.post<{ data: Feedback }>(`/api/v1/quiz/${sessionId}/answer`, {
      question_index: questionIndex,
      question,
      answer,
    }, undefined, LLM_TIMEOUT_MS),
  getResult: (sessionId: string, signal?: AbortSignal) =>
    api.get<{ data: QuizResult }>(`/api/v1/quiz/${sessionId}/result`, signal),
  getHistory: () =>
    api.get<{ data: QuizHistoryItem[] }>("/api/v1/quiz/history"),
  deleteSession: (sessionId: string) =>
    api.delete<{ data: { deleted: string } }>(`/api/v1/quiz/${sessionId}`),
  deleteAllHistory: () =>
    api.delete<{ data: { deleted: string } }>("/api/v1/quiz/history"),
  regenerateQuestion: (sessionId: string, questionIndex: number) =>
    api.post<{ data: { index: number; question: string } }>(
      `/api/v1/quiz/${sessionId}/regenerate/${questionIndex}`,
      {},
      undefined,
      LLM_TIMEOUT_MS,
    ),
};

// --- Correction API ---

export const correctionApi = {
  correct: (text: string, language?: string) =>
    api.post<{ data: CorrectionResult }>("/api/v1/correction/correct", { text, language }, undefined, LLM_TIMEOUT_MS),
  getHistory: () =>
    api.get<{ data: CorrectionHistoryItem[] }>("/api/v1/correction/history"),
  getHistoryItem: (id: number) =>
    api.get<{ data: CorrectionHistoryItem }>(`/api/v1/correction/history/${id}`),
  deleteSession: (id: number) =>
    api.delete(`/api/v1/correction/history/${id}`),
  deleteAllHistory: () =>
    api.delete("/api/v1/correction/history"),
};
