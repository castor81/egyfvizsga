"use client";
import { useState } from "react";
import QuoteField from "@/components/QuoteField";
import { rpc } from "@/lib/api";
import type { Payload } from "@/lib/types";
import { EXAM, EXAM_LABEL, QUESTION_COUNT, STAMP } from "@/lib/config";

export default function Login({ onStart, resumeId, onResume }: { onStart: (p: Payload) => void; resumeId: string | null; onResume: () => void }) {
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) { setErr("Kérjük, adja meg a teljes nevét."); return; }
    if (pw.trim().length < 4) { setErr("Kérjük, adja meg a mai vizsgajelszót."); return; }
    setBusy(true); setErr("");
    try {
      const p = await rpc<Payload & { error?: string }>("egyf_start_exam", { p_name: n, p_exam: EXAM, p_pw: pw });
      if (p.error) { setErr(p.error); setBusy(false); return; }
      try { localStorage.setItem("egyf_attempt", p.attempt_id); } catch {}
      onStart(p);
    } catch (x: any) { setErr(x.message || "Nem sikerült elindítani a tesztet."); setBusy(false); }
  }
  return (
    <div className="login-wrap">
      <QuoteField />
      <div>
        <form className="glass-d login" onSubmit={go}>
          <div className="emblem"><i />Magyar Honvédség<i /></div>
          <h1>Egységes <em>Gyalogostiszti</em> Felkészítés</h1>
          <p className="sub">EGYF – {EXAM_LABEL}, írásbeli vizsga. Kérjük, adja meg a nevét és a mai vizsgajelszót a kezdéshez.</p>
          <label className="lbl" htmlFor="nm">Név</label>
          <div className="field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
            <input id="nm" className="input" placeholder="Vezetéknév Keresztnév" value={name} maxLength={120}
              onChange={(e) => setName(e.target.value)} autoComplete="off" autoFocus />
          </div>
          <label className="lbl" htmlFor="pw" style={{ marginTop: 14, display: "block" }}>Vizsgajelszó</label>
          <div className="field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8"><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 10V7a4 4 0 018 0v3" /></svg>
            <input id="pw" className="input" placeholder="A vizsgáztatótól kapott napi jelszó" value={pw} maxLength={32}
              onChange={(e) => setPw(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </div>
          <div className="err" role="alert">{err}</div>
          <button className="btn btn-gold" style={{ width: "100%", marginTop: 6 }} disabled={busy}>{busy ? "Teszt előkészítése…" : "Teszt indítása →"}</button>
          <p className="hint">A teszt indításához a vizsgáztatótól kapott napi jelszó szükséges. A rendszer {QUESTION_COUNT} véletlenszerűen kiválasztott kérdést ad. Ha egy kérdésre nem tudja a választ, elhalaszthatja: a teszt végén újra előkerül. Az eredmény és a helyes megoldások a teszt befejezése után láthatók.</p>
        </form>
        <div className="footer" style={{ color: "#585857" }}>{STAMP}</div>
      </div>
    </div>
  );
}
