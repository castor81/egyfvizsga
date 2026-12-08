export const APP_VERSION = "1.1.2";
export const APP_DATE = "2026-12-08";
export const PASS_PERCENT = 61;
export const QUESTION_COUNT = 40;
export const STAMP = `v${APP_VERSION} · ${APP_DATE}`;

// Vizsgatípus: ez a példány melyik kérdésbankból vizsgáztat ("szakasz" | "raj")
export const EXAM = "szakasz" as string;
export const PROGRAM = "Egységes Gyalogostiszti Felkészítés";
export const EXAMS: Record<string, string> = { szakasz: "Szakasz fázis", raj: "Raj fázis" };
export const EXAM_LABEL = (EXAMS[EXAM] || EXAM).toLowerCase();
