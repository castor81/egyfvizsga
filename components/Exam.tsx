"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rpc } from "@/lib/api";
import type { Payload, Question } from "@/lib/types";
import { QUESTION_COUNT, STAMP } from "@/lib/config";
import { dur } from "@/lib/format";

type Answers = Record<string, number[]>;

function initialState(p: Payload) {
  const ids = p.questions.map((q) => q.id);
  const s = p.postponed;
  if (s && !Array.isArray(s) && Array.isArray(s.q) && s.q.length === ids.length && [...s.q].sort((a: number, b: number) => a - b).join() === [...ids].sort((a, b) => a - b).join()) {
    return { queue: s.q as number[], pos: Math.min(Math.max(Number(s.p) || 0, 0), ids.length), post: new Set<number>(Array.isArray(s.pp) ? s.pp : []) };
  }
  return { queue: ids, pos: 0, post: new Set<number>() };
}

export default function Exam({ p, onFinished }: { p: Payload; onFinished: (r: Payload) => void }) {
  const qmap = useMemo(() => new Map<number, Question>(p.questions.map((q) => [q.id, q])), [p]);
  const init = useMemo(() => initialState(p), [p]);
  const [answers, setAnswers] = useState<Answers>(p.answers || {});
  const [queue, setQueue] = useState<number[]>(init.queue);
  const [pos, setPos] = useState<number>(init.pos);
  const [post, setPost] = useState<Set<number>>(init.post);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [save, setSave] = useState<"ok" | "saving" | "err">("ok");
  const [now, setNow] = useState(() => Date.now());
  const first = useRef(true);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // automatikus mentés
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSave("saving");
    const t = setTimeout(async () => {
      try {
        await rpc("egyf_save", { p_id: p.attempt_id, p_answers: answers, p_postponed: { q: queue, p: pos, pp: [...post] } });
        setSave("ok");
      } catch { setSave("err"); }
    }, 500);
    return () => clearTimeout(t);
  }, [answers, queue, pos, post, p.attempt_id]);

  const answered = useCallback((id: number) => (answers[String(id)]?.length ?? 0) > 0, [answers]);
  const total = p.questions.length;
  const nAns = p.questions.filter((q) => answered(q.id)).length;
  const nPost = p.questions.filter((q) => post.has(q.id) && !answered(q.id)).length;
  const nLeft = total - nAns;
  const atSummary = pos >= queue.length;
  const q = atSummary ? null : qmap.get(queue[pos])!;
  const numOf = (id: number) => p.questions.findIndex((x) => x.id === id) + 1;
  const elapsed = Math.max(0, Math.floor((now - new Date(p.started_at).getTime()) / 1000));

  function pick(qq: Question, i: number) {
    setAnswers((a) => {
      const k = String(qq.id);
      const cur = a[k] || [];
      let nx: number[];
      if (qq.type === "single") nx = [i];
      else nx = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
      const c = { ...a };
      if (nx.length) c[k] = nx; else delete c[k];
      return c;
    });
    setPost((s) => { if (!s.has(qq.id)) return s; const n = new Set(s); n.delete(qq.id); return n; });
  }
  function orderOf(qq: Question) { return answers[String(qq.id)] ?? qq.options.map((o) => o.i); }
  function move(qq: Question, idx: number, d: number) {
    const arr = [...orderOf(qq)]; const j = idx + d;
    if (j < 0 || j >= arr.length) return;
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    setAnswers((a) => ({ ...a, [String(qq.id)]: arr }));
    setPost((s) => { if (!s.has(qq.id)) return s; const n = new Set(s); n.delete(qq.id); return n; });
  }
  function confirmOrder(qq: Question) { setAnswers((a) => ({ ...a, [String(qq.id)]: orderOf(qq) })); }

  function postpone() {
    if (!q) return;
    setPost((s) => new Set(s).add(q.id));
    if (pos === queue.length - 1) { setPos(queue.length); return; }
    setQueue((qu) => [...qu.filter((x) => x !== q.id), q.id]);
  }
  function goTo(id: number) { const k = queue.indexOf(id); if (k >= 0) setPos(k); }
  function firstOpen() { const id = queue.find((x) => !answered(x)); if (id != null) goTo(id); }

  async function finish() {
    setBusy(true); setErr("");
    try {
      const r = await rpc<Payload>("egyf_finish", { p_id: p.attempt_id, p_answers: answers });
      onFinished(r);
    } catch (x: any) { setErr(x.message || "A befejezés nem sikerült, próbálja újra."); setBusy(false); }
  }

  return (
    <div className="wrap">
      <div className="topbar">
        <div className="brandpill">EGYF vizsga</div>
        <span className="pill">{p.name}</span>
        <div className="grow" />
        <span className="pill" title="Mentés állapota" style={{ opacity: .85 }}>
          <span style={{ width: 8, height: 8, borderRadius: 9, background: save === "ok" ? "#585f35" : save === "saving" ? "#b5850f" : "#a43b26" }} />
          {save === "ok" ? "Mentve" : save === "saving" ? "Mentés…" : "Mentési hiba – újrapróbáljuk"}
        </span>
        <span className="pill pill-d">⏱ {dur(elapsed)}</span>
      </div>

      <div className="statbar">
        <div className="stat"><small>Megválaszolva</small>
          <div className="bar dark"><span style={{ width: `${(100 * nAns) / total}%` }} /><b>{nAns} / {total}</b></div></div>
        <div className="stat"><small>Elhalasztott</small>
          <div className="bar gold"><span style={{ width: `${(100 * nPost) / total}%` }} /><b>{nPost}</b></div></div>
        <div className="stat"><small>Még hátra van</small>
          <div className="bar hatch"><span style={{ width: `${(100 * nLeft) / total}%` }} /><b>{nLeft}</b></div></div>
      </div>

      <div className="grid">
        <div>
          {q ? (
            <div className="glass qcard">
              <div className="qhead">
                <span className="chip">{numOf(q.id)}. kérdés / {total}</span>
                <span className="chip gold">
                  {q.type === "single" ? "Egy helyes válasz" : q.type === "multi" ? "Több helyes válasz is lehet · jó válaszonként 0,5 pont" : "Állítsa helyes sorrendbe"}
                </span>
                {post.has(q.id) && !answered(q.id) && <span className="chip red">Elhalasztva</span>}
              </div>
              <p className="qtext">{q.text}</p>
              {q.image && <img className="qimg" src={q.image} alt="Kérdéshez tartozó ábra" style={{ maxWidth: 560 }} />}

              {q.type === "order" ? (
                <div className="opts">
                  {orderOf(q).map((i, idx, arr) => (
                    <div className="ord" key={i}>
                      <span className="n">{idx + 1}</span>
                      <span className="t">{q.options.find((o) => o.i === i)!.t}</span>
                      <span className="mv">
                        <button className="mvb" aria-label="Feljebb" disabled={idx === 0} onClick={() => move(q, idx, -1)}>↑</button>
                        <button className="mvb" aria-label="Lejjebb" disabled={idx === arr.length - 1} onClick={() => move(q, idx, 1)}>↓</button>
                      </span>
                    </div>
                  ))}
                  {!answered(q.id) && <button className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => confirmOrder(q)}>Ezt a sorrendet rögzítem</button>}
                </div>
              ) : (
                <div className="opts" role={q.type === "single" ? "radiogroup" : "group"}>
                  {q.options.map((o) => {
                    const on = (answers[String(q.id)] || []).includes(o.i);
                    return (
                      <button key={o.i} className={`opt ${on ? "sel" : ""}`} onClick={() => pick(q, o.i)}
                        role={q.type === "single" ? "radio" : "checkbox"} aria-checked={on}>
                        <span className={`mark ${q.type === "single" ? "r" : "c"}`}>{on ? (q.type === "single" ? "●" : "✓") : ""}</span>
                        <span className="t">{o.t}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="qfoot">
                <button className="btn btn-ghost" disabled={pos === 0} onClick={() => setPos(pos - 1)}>← Előző</button>
                <button className="btn btn-ghost" onClick={postpone} title="A kérdés a teszt végén újra előkerül">Nem tudom – halasztás a végére ⏭</button>
                <span className="sp" />
                <button className="btn btn-dark" onClick={() => setPos(pos + 1)}>
                  {pos === queue.length - 1 ? "Összegzés →" : "Tovább →"}
                </button>
              </div>
            </div>
          ) : (
            <div className="glass qcard">
              <h2 style={{ fontSize: 30, marginBottom: 8 }}>Összegzés</h2>
              <p style={{ margin: 0, color: "var(--gray-d)" }}>Elérte a kérdéssor végét. Befejezés előtt ellenőrizze a megválaszolatlan kérdéseket.</p>
              <div className="kv" style={{ maxWidth: 520, marginTop: 18 }}>
                <div><small>Megválaszolva</small><b>{nAns} / {total}</b></div>
                <div><small>Megválaszolatlan</small><b>{nLeft}</b></div>
              </div>
              {nLeft > 0 && (
                <>
                  <p style={{ margin: "20px 0 0", fontWeight: 600 }}>Ezekre még nem válaszolt (kattintson a kérdésre):</p>
                  <div className="sumlist">
                    {queue.filter((id) => !answered(id)).map((id) => (
                      <button key={id} className="sumchip" onClick={() => goTo(id)}>{numOf(id)}. kérdés{post.has(id) ? " ⏭" : ""}</button>
                    ))}
                  </div>
                </>
              )}
              <div className="qfoot">
                <button className="btn btn-ghost" onClick={() => setPos(queue.length - 1)}>← Vissza</button>
                {nLeft > 0 && <button className="btn btn-gold" onClick={firstOpen}>Vissza a megválaszolatlanokhoz</button>}
                <span className="sp" />
                <button className="btn btn-dark" onClick={() => setConfirm(true)}>Teszt befejezése</button>
              </div>
            </div>
          )}
        </div>

        <aside className="glass-d navcard">
          <h3>Kérdések <span>{nAns}/{total}</span></h3>
          <div className="tiles">
            {p.questions.map((qq, i) => {
              const a = answered(qq.id);
              const cls = `tile ${a ? "ans" : post.has(qq.id) ? "post" : ""} ${q && q.id === qq.id ? "cur" : ""}`;
              return <button key={qq.id} className={cls} onClick={() => goTo(qq.id)} aria-label={`${i + 1}. kérdés`}>{i + 1}</button>;
            })}
          </div>
          <div className="legend">
            <span><i style={{ background: "#585f35" }} />megválaszolt</span>
            <span><i style={{ background: "repeating-linear-gradient(45deg,#b5850f 0 3px,#6e4f05 3px 6px)" }} />elhalasztott</span>
            <span><i style={{ background: "rgba(255,255,255,.18)" }} />nyitott</span>
          </div>
          <button className="btn btn-gold finishbtn" onClick={() => setConfirm(true)}>Teszt befejezése</button>
          <p className="hint" style={{ textAlign: "center" }}>{STAMP}</p>
        </aside>
      </div>

      {confirm && (
        <div className="modal-b" onClick={() => !busy && setConfirm(false)}>
          <div className="glass modal" onClick={(e) => e.stopPropagation()} style={{ background: "rgba(255,255,255,.88)" }}>
            <h3>Biztosan befejezi a tesztet?</h3>
            <p style={{ margin: 0 }}>
              {nLeft > 0
                ? <>Még <b>{nLeft}</b> kérdésre nem válaszolt (ezek 0 pontot érnek). </>
                : <>Minden kérdésre válaszolt. </>}
              A befejezés után a válaszok nem módosíthatók; megjelenik az eredmény és a kiértékelés.
            </p>
            {err && <p style={{ color: "var(--red)", fontSize: 13 }}>{err}</p>}
            <div className="row">
              <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirm(false)}>Vissza a teszthez</button>
              <button className="btn btn-red" disabled={busy} onClick={finish}>{busy ? "Kiértékelés…" : "Igen, befejezem"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
