// ============================================================
// API Client Tests
// ============================================================

import { api, chaptersApi, quizApi, ApiError } from "../lib/api";
import type { QuizConfig, Difficulty } from "../types";

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe("API Client", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  describe("request", () => {
    it("should make GET request with correct URL", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: "test" }),
      });

      await api.get("/api/v1/chapters");

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/chapters",
        expect.objectContaining({
          headers: {},
        })
      );
    });

    it("should make POST request with body", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: "created" }),
      });

      await api.post("/api/v1/quiz/start", { chapter_id: "ch-1" });

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/quiz/start",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ chapter_id: "ch-1" }),
        })
      );
    });

    it("should throw ApiError on non-ok response", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: "Not found" }),
      });

      await expect(api.get("/api/v1/chapters/nonexistent")).rejects.toThrow(
        ApiError
      );
    });

    it("should include status and body in ApiError", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: "Server error" }),
      });

      try {
        await api.get("/api/v1/test");
        fail("should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        expect((err as ApiError).status).toBe(500);
        expect((err as ApiError).body).toEqual({ error: "Server error" });
      }
    });

    it("should handle network errors", async () => {
      mockFetch.mockRejectedValue(new Error("Network failure"));

      await expect(api.get("/api/v1/chapters")).rejects.toThrow(
        "Network failure"
      );
    });

    it("should handle JSON parse error in error response", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error("Invalid JSON");
        },
      });

      await expect(api.get("/api/v1/test")).rejects.toThrow(ApiError);
    });
  });

  describe("chaptersApi", () => {
    it("list should call correct endpoint", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: [] }),
      });

      await chaptersApi.list();
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/chapters",
        expect.any(Object)
      );
    });

    it("get should call endpoint with slug", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: { id: "ch-1" } }),
      });

      await chaptersApi.get("01-introduction");
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/chapters/01-introduction",
        expect.any(Object)
      );
    });

    it("markComplete should POST to correct endpoint", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: {} }),
      });

      await chaptersApi.markComplete("01-introduction");
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/chapters/01-introduction/complete",
        expect.objectContaining({ method: "POST" })
      );
    });

    it("getProgress should call correct endpoint", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: { total: 10 } }),
      });

      await chaptersApi.getProgress();
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/progress",
        expect.any(Object)
      );
    });
  });

  describe("quizApi", () => {
    it("start should POST config", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { session_id: "sess-1", questions: [] },
        }),
      });

      const config: QuizConfig = { chapter_id: "ch-1", difficulty: "basic" as Difficulty, count: 5 };
      await quizApi.start(config);

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/quiz/start",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify(config),
        })
      );
    });

    it("submitAnswer should POST answer data", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { is_correct: true, feedback: "Good", explanation: "Yes" },
        }),
      });

      await quizApi.submitAnswer("sess-1", 0, "What is Go?", "A language");

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/quiz/sess-1/answer",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            question_index: 0,
            question: "What is Go?",
            answer: "A language",
          }),
        })
      );
    });

    it("getResult should GET result", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: { score: 100 } }),
      });

      await quizApi.getResult("sess-1");
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/quiz/sess-1/result",
        expect.any(Object)
      );
    });

    it("getHistory should GET history", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ data: { sessions: [] } }),
      });

      await quizApi.getHistory();
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:9200/api/v1/quiz/history",
        expect.any(Object)
      );
    });
  });

  describe("ApiError", () => {
    it("should have correct properties", () => {
      const err = new ApiError(404, { error: "Not found" }, "API 404: /test");
      expect(err.status).toBe(404);
      expect(err.body).toEqual({ error: "Not found" });
      expect(err.message).toBe("API 404: /test");
      expect(err.name).toBe("ApiError");
    });

    it("should be an instance of Error", () => {
      const err = new ApiError(500, null, "error");
      expect(err).toBeInstanceOf(Error);
    });
  });
});
