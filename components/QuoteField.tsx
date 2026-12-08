"use client";
import { useEffect, useState } from "react";

type Q = { la?: string; hu: string; by: string };
const QUOTES: Q[] = [
  { la: "Si vis pacem, para bellum.", hu: "Ha békét akarsz, készülj a háborúra.", by: "Vegetius" },
  { hu: "A háború a politika folytatása más eszközökkel.", by: "Carl von Clausewitz" },
  { hu: "A tervek semmit sem érnek, de a tervezés mindent.", by: "Dwight D. Eisenhower" },
  { hu: "A legfőbb mesterség az ellenség ellenállását harc nélkül megtörni.", by: "Szun-ce" },
  { hu: "Egyetlen terv sem éli túl az ellenséggel való első találkozást.", by: "Helmuth von Moltke (tulajdonított)" },
  { hu: "A hazáért mindhalálig!", by: "NKE Hadtudományi és Honvédtisztképző Kar" },
  { la: "Animus in consulendo liber.", hu: "Szabad szellem a mérlegelésben.", by: "NATO-jelmondat" },
  { la: "Fortes fortuna adiuvat.", hu: "A bátrakat segíti a szerencse.", by: "latin közmondás" },
];

/** Egyetlen, hangsúlyos katonai idézet. inline: a bejelentkező kártya melletti oszlopban; side: rögzítve, a középső kártya jobb oldalán. */
export default function QuoteField({ place = "inline", tone = "light" }: { place?: "inline" | "side"; tone?: "light" | "dark" }) {
  const [q, setQ] = useState<Q | null>(null);
  useEffect(() => { setQ(QUOTES[Math.floor(Math.random() * QUOTES.length)]); }, []);
  if (!q) return null;
  const long = (q.la ? q.la.length : q.hu.length) > 48;
  return (
    <aside className={`qf-one ${place} ${tone}${long ? " long" : ""}`} aria-hidden>
      <figure>
        <span className="qm">“</span>
        {q.la && <div className="la">{q.la}</div>}
        <blockquote>{q.hu}</blockquote>
        <figcaption>{q.by}</figcaption>
      </figure>
    </aside>
  );
}
