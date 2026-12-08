"use client";
import type { Payload } from "@/lib/types";
import { EXAM_LABEL, PASS_PERCENT } from "@/lib/config";
import { pct, pts } from "@/lib/format";
import Review from "./Review";

export default function ResultView({ p, onNew }: { p: Payload; onNew: () => void }) {
  const res = p.result!;
  const ok = res.percent >= PASS_PERCENT;
  const full = res.review.filter((r) => r.points >= r.max).length;
  const part = res.review.filter((r) => r.points > 0 && r.points < r.max).length;
  const wrong = res.review.filter((r) => r.points === 0 && r.answered).length;
  const skipped = res.review.filter((r) => !r.answered).length;
  const R = 82, C = 2 * Math.PI * R;
  const color = ok ? "#585f35" : "#a43b26";
  return (
    <div className="wrap">
      <div className="topbar">
        <div className="brandpill">EGYF · {EXAM_LABEL}</div>
        <span className="pill">{p.name}</span>
        <div className="grow" />
        <button className="btn btn-dark btn-sm" onClick={onNew}>Kilépés</button>
      </div>
      <div className="resgrid">
        <div className="glass hero">
          <div className="ring">
            <svg width="190" height="190" viewBox="0 0 190 190">
              <circle cx="95" cy="95" r={R} fill="none" stroke="rgba(100,93,69,.18)" strokeWidth="14" />
              <circle cx="95" cy="95" r={R} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(100, res.percent) / 100)} />
            </svg>
            <div className="c"><b>{pct(res.percent)}</b><small>{pts(res.score)} / {pts(res.max)} pont</small></div>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <small style={{ color: "var(--gray-d)", fontWeight: 600 }}>Vizsga eredménye</small>
            <div className={`verdict ${ok ? "ok" : "no"}`}>{ok ? "Megfelelt" : "Nem felelt meg"}</div>
            <div className="kv">
              <div><small>Teljesen helyes</small><b>{full}</b></div>
              <div><small>Részben helyes</small><b>{part}</b></div>
              <div><small>Hibás</small><b>{wrong}</b></div>
              <div><small>Megválaszolatlan</small><b>{skipped}</b></div>
            </div>
          </div>
        </div>
        <div className="glass-d thr">
          <h3>Eredményességi szint: {PASS_PERCENT}%</h3>
          <small style={{ color: "#c9c5b4" }}>A megfeleléshez legalább {PASS_PERCENT}%-ot kell elérni.</small>
          <div className="scale">
            <div className="fill" style={{ width: `${Math.min(100, res.percent)}%`, background: ok ? "linear-gradient(90deg,#6f7840,#9aa457)" : "linear-gradient(90deg,#a43b26,#c75a43)" }} />
            <div className="lim" style={{ left: `${PASS_PERCENT}%` }}><em>{PASS_PERCENT}%</em></div>
          </div>
          <small style={{ color: "#c9c5b4" }}>Az Ön eredménye: <b style={{ color: "#fff" }}>{pct(res.percent)}</b></small>
          <p className="hint" style={{ marginTop: 20 }}>
            Pontozás: egy helyes válaszos kérdés 1 pont; több helyes válasz esetén jó válaszonként 0,5 pont, a téves jelölés 0,5 pont levonással jár (kérdésenként legalább 0 pont). A sorrendezős kérdés csak hibátlan sorrendre ér 1 pontot.
          </p>
        </div>
      </div>
      <h2 style={{ fontSize: 28, margin: "0 0 6px" }}>Kiértékelés és áttekintés</h2>
      <p style={{ margin: "0 0 12px", color: "var(--gray-d)", fontSize: 14 }}>Minden kérdésnél látható a helyes megoldás és az Ön válasza.</p>
      <Review items={res.review} />
    </div>
  );
}
