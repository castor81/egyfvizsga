export type QType = "single" | "multi" | "order";
export type Opt = { i: number; t: string };
export type Question = { id: number; text: string; type: QType; image: string | null; options: Opt[] };
export type ReviewItem = {
  id: number; text: string; type: QType; image: string | null;
  options?: { i: number; t: string; c: boolean; sel: boolean }[];
  correct_order?: string[]; given?: string[];
  points: number; max: number; answered: boolean;
};
export type Result = { score: number; max: number; percent: number; review: ReviewItem[] };
export type Payload = {
  attempt_id: string; name: string; status: "in_progress" | "finished"; started_at: string;
  answers: Record<string, number[]>; postponed: any; questions: Question[]; result: Result | null;
};
export type Attempt = {
  id: string; name: string; exam: string; status: "in_progress" | "finished"; started_at: string; finished_at: string | null;
  duration_s: number | null; score: number | null; max_score: number | null; percent: number | null;
  passed: boolean | null; answered: number;
};
export type QStat = { id: number; text: string; type: QType; exam: string | null; chapter: string | null; asked: number; pct: number };
export type Summary = {
  total: number; finished: number; in_progress: number; passed: number; failed: number;
  avg_percent: number | null; best_percent: number | null; worst_percent: number | null; avg_duration_s: number | null;
};
