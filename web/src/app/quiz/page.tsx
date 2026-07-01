// ============================================================
// Navisha Learn — Quiz Setup Page
// ============================================================

import QuizSetup from "@/components/quiz/QuizSetup";
import RequireAuth from "@/components/shared/RequireAuth";

export default function QuizPage() {
  return (
    <RequireAuth>
      <QuizSetup />
    </RequireAuth>
  );
}
