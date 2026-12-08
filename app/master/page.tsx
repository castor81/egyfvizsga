"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { rpc } from "@/lib/api";
import type { Attempt, QStat, ReviewItem, Summary } from "@/lib/types";
import { EXAMS, PASS_PERCENT, STAMP } from "@/lib/config";
import { dt, dur, pct, pts } from "@/lib/format";
import Review from "@/components/Review";

type Data = { attempts: Attempt[]; summary: Summary; qstats: QStat[] };
type SortKey = "name" | "exam" | "started_at" | "duration_s" | "score" | "percent";

const examName = (e: string | null | undefined) => (e && EXAMS[e]) || e || "–";
function summarize(a: Attempt[]): Summary {
  const fin = a.filter((x) => x.status === "finished" && x.percent != null);
  const avg = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
  const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);
  const pc = fin.map((x) => x.percent as number);
  const du = fin.filter((x) => x.duration_s != null).map((x) => x.duration_s as number);
  return {
    total: a.length, finished: a.filter((x) => x.status === "finished").length,
    in_progress: a.filter((x) => x.status !== "finished").length,
    passed: fin.filter((x) => x.passed).length, failed: fin.filter((x) => !x.passed).length,
    avg_percent: r1(avg(pc)), best_percent: pc.length ? Math.max(...pc) : null, worst_percent: pc.length ? Math.min(...pc) : null,
    avg_duration_s: du.length ? Math.round(avg(du) as number) : null,
  };
}

export default function Master() {
  const [pin, setPin] = useState("");
  const [authPin, setAuthPin] = useState<string | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"res" | "q">("res");
  const [qs, setQs] = useState("");
  const [fs, setFs] = useState<"all" | "ok" | "no" | "prog">("all");
  const [ex, setEx] = useState<string>("all");
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: "started_at", d: -1 });
  const [detail, setDetail] = useState<null | { name: string; started_at: string; finished_at: string | null; review: ReviewItem[]; score: number; max: number; percent: number } | "loading" | "none">(null);
  const [exporting, setExporting] = useState("");

  const load = useCallback(async (p: string) => {
    setBusy(true); setErr("");
    try {
      const r = await rpc<any>("egyf_master", { p_pin: p });
      if (!r.ok) {
        setErr(r.error === "locked" ? "Túl sok sikertelen próbálkozás. Próbálja újra 10 perc múlva." : "Hibás PIN-kód.");
        setAuthPin(null); try { sessionStorage.removeItem("egyf_pin"); } catch {}
      } else {
        setData({ attempts: r.attempts, summary: r.summary, qstats: r.qstats });
        setAuthPin(p); try { sessionStorage.setItem("egyf_pin", p); } catch {}
      }
    } catch (x: any) { setErr(x.message || "Hiba történt."); }
    setBusy(false);
  }, []);

  useEffect(() => { try { const p = sessionStorage.getItem("egyf_pin"); if (p) load(p); } catch {} }, [load]);

  const byExam = useMemo(() => (data ? data.attempts.filter((x) => ex === "all" || x.exam === ex) : []), [data, ex]);
  const qstatsF = useMemo(() => (data ? data.qstats.filter((x) => ex === "all" || x.exam === ex) : []), [data, ex]);
  const sum = useMemo(() => summarize(byExam), [byExam]);
  const examKeys = useMemo(() => Array.from(new Set([...Object.keys(EXAMS), ...(data ? data.attempts.map((x) => x.exam) : [])])), [data]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = qs.trim().toLowerCase();
    let a = byExam.filter((x) => (!q || x.name.toLowerCase().includes(q)) &&
      (fs === "all" || (fs === "prog" ? x.status !== "finished" : x.status === "finished" && (fs === "ok" ? x.passed : !x.passed))));
    const { k, d } = sort;
    a = [...a].sort((x, y) => {
      const A: any = (x as any)[k], B: any = (y as any)[k];
      if (A == null && B == null) return 0; if (A == null) return 1; if (B == null) return -1;
      return (typeof A === "string" ? A.localeCompare(B, "hu") : A - B) * d;
    });
    return a;
  }, [data, byExam, qs, fs, sort]);

  async function open(a: Attempt) {
    if (!authPin) return;
    if (a.status !== "finished") { setDetail("none"); return; }
    setDetail("loading");
    try {
      const r = await rpc<any>("egyf_master_detail", { p_pin: authPin, p_id: a.id });
      if (!r.ok || !r.result) { setDetail("none"); return; }
      setDetail({ name: r.name, started_at: r.started_at, finished_at: r.finished_at, review: r.result.review, score: r.result.score, max: r.result.max, percent: r.result.percent });
    } catch { setDetail("none"); }
  }
  async function exp(kind: "xlsx" | "pdf") {
    if (!data) return;
    setExporting(kind);
    try {
      const m = await import("@/lib/exporters");
      const lab = ex === "all" ? "Minden vizsgatípus" : examName(ex);
      if (kind === "xlsx") await m.exportXlsx(byExam, qstatsF, sum, lab, ex);
      else await m.exportPdf(byExam, qstatsF, sum, lab, ex);
    } catch (x: any) { setErr("Az export nem sikerült: " + (x.message || x)); }
    setExporting("");
  }
  const th = (k: SortKey, l: string) => (
    <th onClick={() => setSort((s) => ({ k, d: s.k === k ? (s.d === 1 ? -1 : 1) : 1 }))}>{l}{sort.k === k ? (sort.d === 1 ? " ▲" : " ▼") : ""}</th>
  );

  if (!authPin || !data) {
    return (
      <div className="login-wrap">
        <form className="glass-d login" onSubmit={(e) => { e.preventDefault(); if (pin) load(pin); }}>
          <div className="emblem"><i />Master felület<i /></div>
          <h1>Eredmények <em>áttekintése</em></h1>
          <p className="sub">Az összesített vizsgaeredmények megtekintéséhez adja meg a PIN-kódot.</p>
          <label className="lbl" htmlFor="pin">PIN-kód</label>
          <div className="field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8"><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 10V7a4 4 0 018 0v3" /></svg>
            <input id="pin" className="input" type="password" inputMode="numeric" autoComplete="off" autoFocus value={pin}
              onChange={(e) => setPin(e.target.value)} placeholder="••••••••" />
          </div>
          <div className="err" role="alert">{err}</div>
          <button className="btn btn-gold" style={{ width: "100%", marginTop: 6 }} disabled={busy || !pin}>{busy ? "Ellenőrzés…" : "Belépés →"}</button>
          <p className="hint"><a href="/" style={{ color: "#e3b341" }}>← Vissza a vizsgafelületre</a></p>
        </form>
      </div>
    );
  }

  const s = sum;
  return (
    <div className="wrap">
      <div className="topbar">
        <div className="brandpill">EGYF · Master</div>
        <div className="grow" />
        <button className="btn btn-ghost btn-sm" onClick={() => authPin && load(authPin)} disabled={busy}>{busy ? "Frissítés…" : "↻ Frissítés"}</button>
        <button className="btn btn-gold btn-sm" onClick={() => exp("xlsx")} disabled={!!exporting || !byExam.length}>{exporting === "xlsx" ? "Készül…" : "⬇ Excel (.xlsx)"}</button>
        <button className="btn btn-dark btn-sm" onClick={() => exp("pdf")} disabled={!!exporting || !byExam.length}>{exporting === "pdf" ? "Készül…" : "⬇ PDF"}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => { try { sessionStorage.removeItem("egyf_pin"); } catch {} setAuthPin(null); setData(null); setPin(""); }}>Kilépés</button>
      </div>
      {err && <div className="glass" style={{ padding: 12, marginBottom: 12, color: "var(--red)" }}>{err}</div>}

      <div className="tiles6">
        <div className="glass kpi dark"><small>Összes kísérlet</small><b>{s.total}</b></div>
        <div className="glass kpi"><small>Befejezett</small><b>{s.finished}</b></div>
        <div className="glass kpi"><small>Megfelelt ({PASS_PERCENT}%+)</small><b style={{ color: "var(--green)" }}>{s.passed}</b></div>
        <div className="glass kpi"><small>Nem felelt meg</small><b style={{ color: "var(--red)" }}>{s.failed}</b></div>
        <div className="glass kpi"><small>Átlagos eredmény</small><b>{pct(s.avg_percent)}</b></div>
        <div className="glass kpi"><small>Átlagos időtartam</small><b>{dur(s.avg_duration_s)}</b></div>
      </div>

      <div className="tabs" style={{ marginBottom: 8 }}>
        <span style={{ alignSelf: "center", fontSize: 13, color: "var(--gray-d)", marginRight: 4 }}>Vizsgatípus:</span>
        <button className={`fbtn ${ex === "all" ? "on" : ""}`} onClick={() => setEx("all")}>Mind ({data.attempts.length})</button>
        {examKeys.map((k) => (
          <button key={k} className={`fbtn ${ex === k ? "on" : ""}`} onClick={() => setEx(k)}>{examName(k)} ({data.attempts.filter((x) => x.exam === k).length})</button>
        ))}
      </div>
      <div className="tabs">
        <button className={`fbtn ${tab === "res" ? "on" : ""}`} onClick={() => setTab("res")}>Eredmények ({byExam.length})</button>
        <button className={`fbtn ${tab === "q" ? "on" : ""}`} onClick={() => setTab("q")}>Kérdésstatisztika</button>
      </div>

      {tab === "res" ? (
        <div className="glass" style={{ padding: 18 }}>
          <div className="toolbar">
            <input className="input light" placeholder="Keresés névre…" value={qs} onChange={(e) => setQs(e.target.value)} />
            {([["all", "Mind"], ["ok", "Megfelelt"], ["no", "Nem felelt meg"], ["prog", "Folyamatban"]] as const).map(([k, l]) => (
              <button key={k} className={`fbtn ${fs === k ? "on" : ""}`} onClick={() => setFs(k)}>{l}</button>
            ))}
            <span style={{ marginLeft: "auto", fontSize: 13, color: "var(--gray-d)" }}>{rows.length} találat</span>
          </div>
          {rows.length === 0 ? <div className="empty">Nincs megjeleníthető eredmény.</div> : (
            <div className="tablewrap">
              <table className="t">
                <thead><tr><th>#</th>{th("name", "Név")}{th("exam", "Vizsga")}{th("started_at", "Kezdés")}<th>Befejezés</th>{th("duration_s", "Idő")}<th>Megv.</th>{th("score", "Pont")}{th("percent", "Eredmény")}<th>Minősítés</th></tr></thead>
                <tbody>
                  {rows.map((a, i) => (
                    <tr className="row" key={a.id} onClick={() => open(a)}>
                      <td>{i + 1}</td><td><b>{a.name}</b></td><td>{examName(a.exam)}</td><td>{dt(a.started_at)}</td><td>{dt(a.finished_at)}</td>
                      <td>{dur(a.duration_s)}</td><td>{a.answered}/40</td>
                      <td>{a.score == null ? "–" : `${pts(a.score)} / ${pts(a.max_score)}`}</td>
                      <td><b>{pct(a.percent)}</b></td>
                      <td>{a.status !== "finished" ? <span className="badge prog">Folyamatban</span> : a.passed ? <span className="badge ok">Megfelelt</span> : <span className="badge no">Nem felelt meg</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint" style={{ color: "var(--gray-d)" }}>Kattintson egy sorra a részletes kiértékeléshez. {STAMP}</p>
        </div>
      ) : (
        <div className="glass" style={{ padding: 18 }}>
          {qstatsF.length === 0 ? <div className="empty">Még nincs befejezett teszt.</div> : (
            <div className="tablewrap"><table className="t">
              <thead><tr><th>Sz.</th><th>Vizsga</th><th>Fejezet</th><th>Kérdés</th><th>Feltett</th><th>Átlagos teljesítmény</th></tr></thead>
              <tbody>{qstatsF.map((x) => (
                <tr key={x.id}><td>{x.id}</td><td>{examName(x.exam)}</td><td style={{ whiteSpace: "normal" }}>{x.chapter || "–"}</td><td style={{ whiteSpace: "normal", minWidth: 360 }}>{x.text.replace(/\n/g, " ")}</td><td>{x.asked}</td>
                  <td><b style={{ color: x.pct < PASS_PERCENT ? "var(--red)" : "var(--green)" }}>{pct(x.pct)}</b></td></tr>))}
              </tbody></table></div>
          )}
        </div>
      )}

      {detail && (
        <div className="modal-b" onClick={() => setDetail(null)}>
          <div className="modal wide glass" style={{ background: "rgba(244,241,230,.94)" }} onClick={(e) => e.stopPropagation()}>
            {detail === "loading" ? <p>Betöltés…</p> : detail === "none" ? <p>Ehhez a kísérlethez nincs kiértékelés (a teszt nincs befejezve).</p> : (
              <>
                <h3>{detail.name}</h3>
                <p style={{ margin: "0 0 14px", color: "var(--gray-d)" }}>
                  {dt(detail.started_at)} – {dt(detail.finished_at)} · <b>{pts(detail.score)} / {pts(detail.max)} pont ({pct(detail.percent)})</b> ·{" "}
                  {detail.percent >= PASS_PERCENT ? "Megfelelt" : "Nem felelt meg"}
                </p>
                <Review items={detail.review} />
              </>
            )}
            <div className="row"><button className="btn btn-dark" onClick={() => setDetail(null)}>Bezárás</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
