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
  { hu: "A jó terv, amelyet ma erélyesen végrehajtanak, többet ér a tökéletes tervnél, amelyet jövő héten.", by: "George S. Patton (tulajdonított)" },
  { hu: "A harcban a lelki erő úgy aránylik a fizikaihoz, mint három az egyhez.", by: "Napóleon (tulajdonított)" },
  { la: "Fortes fortuna adiuvat.", hu: "A bátrakat segíti a szerencse.", by: "latin közmondás" },
];

function pick(n: number, seed: number): Q[] {
  const a = QUOTES.map((_, i) => i);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(((Math.sin(seed + i) + 1) / 2) * 1000) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n).map((i) => QUOTES[i]);
}

/** Dekoratív katonai idézetek az üres, negatív terekben. Csak széles képernyőn jelenik meg. */
export default function QuoteField({ place = "right", tone = "light", count = 3 }: { place?: "right" | "left" | "sides"; tone?: "light" | "dark"; count?: number }) {
  const [step, setStep] = useState(0);
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1000)); const t = setInterval(() => setStep((s) => s + 1), 14000); return () => clearInterval(t); }, []);
  const list = pick(Math.min(QUOTES.length, count * 3), seed);
  const col = (k: number, cls: string) => {
    const q = list[(k + step * count) % list.length];
    return (
      <div className={`qf ${cls} ${tone}`} aria-hidden key={cls}>
        <figure key={`${k}-${step}`}>
          <span className="qm">“</span>
          {q.la && <div className="la">{q.la}</div>}
          <blockquote>{q.hu}</blockquote>
          <figcaption>— {q.by}</figcaption>
        </figure>
      </div>
    );
  };
  if (place === "sides") return (<>{col(0, "qf-l")}{col(1, "qf-r")}</>);
  if (place === "left") return col(0, "qf-l");
  return (
    <div className={`qf-stack ${tone}`} aria-hidden>
      {Array.from({ length: count }, (_, k) => {
        const q = list[(k + step * count) % list.length];
        return (
          <figure key={`${k}-${step}`} className={`qf-item i${k}`}>
            <span className="qm">“</span>
            {q.la && <div className="la">{q.la}</div>}
            <blockquote>{q.hu}</blockquote>
            <figcaption>— {q.by}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}
