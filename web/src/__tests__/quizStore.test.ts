// ============================================================
// Quiz Store Tests
// ============================================================

import { useQuizStore } from "../store/quizStore";

// Mock sessionStorage
const mockSessionStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(window, "sessionStorage", {
  value: mockSessionStorage,
});

// Mock the quizApi
jest.mock("../lib/api", () => ({
  quizApi: {
    start: jest.fn(),
    submitAnswer: jest.fn(),
    getResult: jest.fn(),
    getHistory: jest.fn(),
  },
}));

import { quizApi } from "../lib/api";

describe("quizStore", () => {
  beforeEach(() => {
    mockSessionStorage.clear();
    useQuizStore.getState().resetQuiz();
    jest.clearAllMocks();
  });

  describe("initial state", () => {
    it("should have correct initial state", () => {
      const state = useQuizStore.getState();
      expect(state.phase).toBe("setup");
      expect(state.sessionId).toBeNull();
      expect(state.currentIndex).toBe(0);
      expect(state.questions).toEqual([]);
      expect(state.answers).toEqual({});
      expect(state.feedbacks).toEqual({});
      expect(state.isSubmitting).toBe(false);
      expect(state.isComplete).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe("state machine transitions", () => {
    it("should transition from setup to starting when startQuiz is called", () => {
      const { startQuiz } = useQuizStore.getState();
      startQuiz({ chapter_id: "ch-1", difficulty: "basic", count: 5 });

      // Should immediately set phase to starting
      expect(useQuizStore.getState().phase).toBe("starting");
    });

    it("should transition from starting to answering on successful start", async () => {
      const mockQuestions = [
        { id: "q1", index: 0, text: "What is Go?" },
        { id: "q2", index: 1, text: "What is Gin?" },
      ];

      (quizApi.start as jest.Mock).mockResolvedValue({
        data: { session_id: "sess-001", questions: mockQuestions },
      });

      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 2,
      });

      const state = useQuizStore.getState();
      expect(state.phase).toBe("answering");
      expect(state.sessionId).toBe("sess-001");
      expect(state.questions).toHaveLength(2);
      expect(state.currentIndex).toBe(0);
    });

    it("should transition back to setup on start failure", async () => {
      (quizApi.start as jest.Mock).mockRejectedValue(new Error("Network error"));

      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 5,
      });

      const state = useQuizStore.getState();
      expect(state.phase).toBe("setup");
      expect(state.error).toBe("Network error");
    });

    it("should transition to submitting when submitAnswer is called", async () => {
      // Setup: start a quiz first
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [{ id: "q1", index: 0, text: "Q1?" }],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 1,
      });

      // submitAnswer sets phase to submitting synchronously before await
      (quizApi.submitAnswer as jest.Mock).mockResolvedValue({
        data: { is_correct: true, feedback: "Good", explanation: "Yes" },
      });

      useQuizStore.getState().submitAnswer("my answer");

      // After calling submitAnswer, phase should be submitting
      expect(useQuizStore.getState().phase).toBe("submitting");
    });

    it("should transition to completing on last answer", async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [{ id: "q1", index: 0, text: "Q1?" }],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 1,
      });

      (quizApi.submitAnswer as jest.Mock).mockResolvedValue({
        data: { is_correct: true, feedback: "Good", explanation: "Yes" },
      });

      await useQuizStore.getState().submitAnswer("answer");

      const state = useQuizStore.getState();
      expect(state.phase).toBe("completing");
      expect(state.isComplete).toBe(true);
    });

    it("should advance currentIndex on non-last answer", async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [
            { id: "q1", index: 0, text: "Q1?" },
            { id: "q2", index: 1, text: "Q2?" },
          ],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 2,
      });

      (quizApi.submitAnswer as jest.Mock).mockResolvedValue({
        data: { is_correct: true, feedback: "Good", explanation: "Yes" },
      });

      await useQuizStore.getState().submitAnswer("answer 1");

      const state = useQuizStore.getState();
      expect(state.currentIndex).toBe(1);
      expect(state.phase).toBe("answering");
      expect(state.answers[0]).toBe("answer 1");
    });
  });

  describe("submitAnswer flow", () => {
    it("should not submit if sessionId is null", async () => {
      // Don't start quiz - sessionId is null
      await useQuizStore.getState().submitAnswer("answer");
      expect(quizApi.submitAnswer).not.toHaveBeenCalled();
    });

    it("should store answer and feedback after successful submit", async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [{ id: "q1", index: 0, text: "Q1?" }],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 1,
      });

      (quizApi.submitAnswer as jest.Mock).mockResolvedValue({
        data: { is_correct: true, feedback: "Correct!", explanation: "Because..." },
      });

      await useQuizStore.getState().submitAnswer("my answer");

      const state = useQuizStore.getState();
      expect(state.answers[0]).toBe("my answer");
      expect(state.feedbacks[0]).toEqual({
        is_correct: true,
        feedback: "Correct!",
        explanation: "Because...",
      });
    });

    it("should handle submit error gracefully", async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [{ id: "q1", index: 0, text: "Q1?" }],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 1,
      });

      (quizApi.submitAnswer as jest.Mock).mockRejectedValue(new Error("Timeout"));

      await useQuizStore.getState().submitAnswer("answer");

      const state = useQuizStore.getState();
      expect(state.phase).toBe("answering");
      expect(state.submitError).toBe("Timeout");
      expect(state.isSubmitting).toBe(false);
    });
  });

  describe("navigation", () => {
    beforeEach(async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [
            { id: "q1", index: 0, text: "Q1?" },
            { id: "q2", index: 1, text: "Q2?" },
            { id: "q3", index: 2, text: "Q3?" },
          ],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 3,
      });
    });

    it("goToNext should advance index", () => {
      useQuizStore.getState().setAnswer(0, "answer for q1");
      useQuizStore.getState().goToNext();
      expect(useQuizStore.getState().currentIndex).toBe(1);
    });

    it("goToNext should not exceed last question", () => {
      useQuizStore.getState().setAnswer(0, "answer for q1");
      useQuizStore.getState().goToNext();
      useQuizStore.getState().setAnswer(1, "answer for q2");
      useQuizStore.getState().goToNext(); // should not go beyond 2
      expect(useQuizStore.getState().currentIndex).toBe(2);
    });

    it("goToPrevious should decrease index", () => {
      useQuizStore.getState().setAnswer(0, "answer for q1");
      useQuizStore.getState().goToNext();
      useQuizStore.getState().goToPrevious();
      expect(useQuizStore.getState().currentIndex).toBe(0);
    });

    it("goToPrevious should not go below 0", () => {
      useQuizStore.getState().goToPrevious();
      expect(useQuizStore.getState().currentIndex).toBe(0);
    });
  });

  describe("resetQuiz", () => {
    it("should reset all state to initial values", async () => {
      (quizApi.start as jest.Mock).mockResolvedValue({
        data: {
          session_id: "sess-001",
          questions: [{ id: "q1", index: 0, text: "Q1?" }],
        },
      });
      await useQuizStore.getState().startQuiz({
        chapter_id: "ch-1",
        difficulty: "basic",
        count: 1,
      });

      useQuizStore.getState().resetQuiz();

      const state = useQuizStore.getState();
      expect(state.phase).toBe("setup");
      expect(state.sessionId).toBeNull();
      expect(state.currentIndex).toBe(0);
      expect(state.questions).toEqual([]);
      expect(state.answers).toEqual({});
      expect(state.feedbacks).toEqual({});
      expect(state.isSubmitting).toBe(false);
      expect(state.isComplete).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe("setAnswer", () => {
    it("should set answer for given index", () => {
      useQuizStore.getState().setAnswer(0, "draft answer");
      expect(useQuizStore.getState().answers[0]).toBe("draft answer");
    });

    it("should not affect other answers", () => {
      useQuizStore.getState().setAnswer(0, "answer 0");
      useQuizStore.getState().setAnswer(1, "answer 1");
      const state = useQuizStore.getState();
      expect(state.answers[0]).toBe("answer 0");
      expect(state.answers[1]).toBe("answer 1");
    });
  });
});
