"use client";
import { useState } from "react";
import type { ReviewItem } from "@/lib/types";
import { pts } from "@/lib/format";

type F = "all" | "wrong" | "part" | "skipped";

function kind(r: ReviewItem): "full" | "part" | "zero" {
  if (r.points >= r.max) return "full";
  if (r.points > 0) return "part";
  return "zero";
}

export default function Review({ items }: { items: ReviewItem[] }) {
  const [f, setF] = useState<F>("all");
  const list = items.map((r, n) => ({ r, n })).filter(({ r }) =>
    f === "all" ? true : f === "wrong" ? kind(r) === "zero" && r.answered : f === "part" ? kind(r) === "part" : !r.answered
  );
  const cnt = (x: F) => items.filter((r) => (x === "all" ? true : x === "wrong" ? kind(r) === "zero" && r.answered : x === "part" ? kind(r) === "part" : !r.answered)).length;
  const tabs: [F, string][] = [["all", "Mind"], ["wrong", "Hibás"], ["part", "Részben helyes"], ["skipped", "Kihagyott"]];
  return (
    <div>
      <div className="filters">
        {tabs.map(([k, l]) => (
          <button key={k} className={`fbtn ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{l} ({cnt(k)})</button>
        ))}
      </div>
      {list.length === 0 && <div className="glass empty">Nincs ilyen kérdés.</div>}
      {list.map(({ r, n }) => (
        <div className="rv glass" key={r.id + "-" + n}>
          <div className="top">
            <span className="chip">{n + 1}. kérdés</span>
            <span className="chip">{r.type === "single" ? "Egy helyes válasz" : r.type === "multi" ? "Több helyes válasz" : "Sorrendezés"}</span>
            {!r.answered && <span className="chip red">Nem válaszolt</span>}
            <span className={`score ${kind(r)}`}>{pts(r.points)} / {pts(r.max)} pont</span>
          </div>
          <p className="qt">{r.text}</p>
          {r.image && <img className="qimg" src={r.image} alt="Kérdéshez tartozó ábra" style={{ maxWidth: 520 }} />}
          {r.type === "order" ? (
            <div className="two">
              <div><h4>Az Ön sorrendje</h4>{r.given && r.given.length ? <ol>{r.given.map((g, i) => <li key={i}>{g}</li>)}</ol> : <em>nincs megadva</em>}</div>
              <div><h4>Helyes sorrend</h4><ol>{(r.correct_order || []).map((g, i) => <li key={i}>{g}</li>)}</ol></div>
            </div>
          ) : (
            (r.options || []).map((o) => {
              const cls = o.c && o.sel ? "good" : !o.c && o.sel ? "bad" : o.c && !o.sel ? "miss" : "";
              const ic = o.c && o.sel ? "✓" : !o.c && o.sel ? "✕" : o.c ? "✓" : "";
              const tag = o.c && o.sel ? "helyes, Ön ezt jelölte" : !o.c && o.sel ? "Ön ezt jelölte – téves" : o.c ? "ez is helyes lett volna" : "";
              return (
                <div key={o.i} className={`ro ${cls}`}>
                  <span className="ic">{ic}</span><span>{o.t}</span>{tag && <span className="tag">{tag}</span>}
                </div>
              );
            })
          )}
        </div>
      ))}
    </div>
  );
}
