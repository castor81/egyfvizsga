import type { Attempt, QStat, Summary } from "./types";
import { APP_VERSION, EXAMS, PASS_PERCENT } from "./config";
const examName = (e: string | null | undefined) => (e && EXAMS[e]) || e || "–";
import { dur, dt, pct, pts } from "./format";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const base = (ex = "all") => `egyf_vizsga_eredmenyek${ex === "all" ? "" : "_" + ex}_v${APP_VERSION}_${today()}`;
const verdict = (a: Attempt) => (a.status !== "finished" ? "Folyamatban" : a.passed ? "Megfelelt" : "Nem felelt meg");

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportXlsx(attempts: Attempt[], qstats: QStat[], summary: Summary, label = "Minden vizsgatípus", ex = "all") {
  const mod: any = await import("exceljs");
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "EGYF vizsga"; wb.created = new Date();
  const head = (ws: any) => {
    const r = ws.getRow(1);
    r.font = { bold: true, color: { argb: "FFF4F1E6" } };
    r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF262A3D" } };
    r.alignment = { vertical: "middle" }; r.height = 24;
  };

  const ws = wb.addWorksheet("Összesítő", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Sorszám", key: "n", width: 9 },
    { header: "Név", key: "name", width: 34 },
    { header: "Vizsga", key: "exam", width: 14 },
    { header: "Kezdés", key: "start", width: 18 },
    { header: "Befejezés", key: "end", width: 18 },
    { header: "Időtartam", key: "dur", width: 11 },
    { header: "Megválaszolt kérdés", key: "ans", width: 20 },
    { header: "Pont", key: "score", width: 9 },
    { header: "Max. pont", key: "max", width: 11 },
    { header: "Eredmény (%)", key: "pct", width: 14 },
    { header: "Minősítés", key: "v", width: 16 },
  ];
  head(ws);
  const sorted = [...attempts].sort((a, b) => a.started_at.localeCompare(b.started_at));
  sorted.forEach((a, i) => {
    const r = ws.addRow({
      n: i + 1, name: a.name, exam: examName(a.exam), start: dt(a.started_at), end: dt(a.finished_at), dur: dur(a.duration_s),
      ans: a.answered, score: a.score, max: a.max_score, pct: a.percent == null ? null : a.percent / 100, v: verdict(a),
    });
    r.getCell("pct").numFmt = "0.0%";
    r.getCell("score").numFmt = "0.0"; r.getCell("max").numFmt = "0.0";
    const c = r.getCell("v");
    if (a.status === "finished") {
      c.font = { bold: true, color: { argb: a.passed ? "FF3D4322" : "FF7C2716" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: a.passed ? "FFDCDFC8" : "FFF0D3CC" } };
    }
  });
  ws.autoFilter = { from: "A1", to: "K1" };
  const s = wb.addWorksheet("Statisztika");
  s.columns = [{ width: 38 }, { width: 18 }];
  const rows: [string, any][] = [
    ["Vizsgatípus", label], ["Eredményességi szint", `${PASS_PERCENT}%`],
    ["Összes kísérlet", summary.total], ["Befejezett", summary.finished], ["Folyamatban", summary.in_progress],
    ["Megfelelt", summary.passed], ["Nem felelt meg", summary.failed],
    ["Átlagos eredmény", pct(summary.avg_percent)], ["Legjobb eredmény", pct(summary.best_percent)],
    ["Leggyengébb eredmény", pct(summary.worst_percent)], ["Átlagos időtartam", dur(summary.avg_duration_s)],
    ["Exportálva", dt(new Date().toISOString())], ["Verzió", `v${APP_VERSION}`],
  ];
  rows.forEach(([k, v]) => { const r = s.addRow([k, v]); r.getCell(1).font = { bold: true }; });

  const q = wb.addWorksheet("Kérdésstatisztika", { views: [{ state: "frozen", ySplit: 1 }] });
  q.columns = [
    { header: "Kérdés sz.", key: "id", width: 11 }, { header: "Vizsga", key: "ex", width: 14 }, { header: "Fejezet", key: "ch", width: 24 }, { header: "Kérdés", key: "t", width: 90 },
    { header: "Típus", key: "ty", width: 16 }, { header: "Feltett (db)", key: "a", width: 13 },
    { header: "Átlagos teljesítmény", key: "p", width: 20 },
  ];
  head(q);
  const tn: Record<string, string> = { single: "Egy válasz", multi: "Több válasz", order: "Sorrendezés" };
  qstats.forEach((x) => {
    const r = q.addRow({ id: x.id, ex: examName(x.exam), ch: x.chapter || "", t: x.text.replace(/\n/g, " "), ty: tn[x.type] || x.type, a: x.asked, p: x.pct / 100 });
    r.getCell("p").numFmt = "0.0%"; r.getCell("t").alignment = { wrapText: true, vertical: "top" };
  });
  q.autoFilter = { from: "A1", to: "G1" };

  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${base(ex)}.xlsx`);
}

async function loadFont(url: string) {
  const buf = await (await fetch(url)).arrayBuffer();
  let bin = ""; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function exportPdf(attempts: Attempt[], qstats: QStat[], summary: Summary, label = "Minden vizsgatípus", ex = "all") {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const [reg, bold] = await Promise.all([loadFont("/fonts/DejaVuSans.ttf"), loadFont("/fonts/DejaVuSans-Bold.ttf")]);
  doc.addFileToVFS("DejaVuSans.ttf", reg); doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.addFileToVFS("DejaVuSans-Bold.ttf", bold); doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
  doc.setFont("DejaVu", "bold"); doc.setFontSize(17); doc.setTextColor(38, 42, 61);
  doc.text("Egységes Gyalogostiszti Felkészítés (EGYF) – vizsgaeredmények", 14, 16);
  doc.setFont("DejaVu", "normal"); doc.setFontSize(9); doc.setTextColor(88, 88, 87);
  doc.text(`Vizsgatípus: ${label}   ·   Exportálva: ${dt(new Date().toISOString())}   ·   Eredményességi szint: ${PASS_PERCENT}%   ·   v${APP_VERSION}`, 14, 22);
  const sum = [
    `Összes kísérlet: ${summary.total}`, `Befejezett: ${summary.finished}`, `Megfelelt: ${summary.passed}`,
    `Nem felelt meg: ${summary.failed}`, `Átlag: ${pct(summary.avg_percent)}`, `Átlagos idő: ${dur(summary.avg_duration_s)}`,
  ].join("   |   ");
  doc.text(sum, 14, 28);

  const sorted = [...attempts].sort((a, b) => a.started_at.localeCompare(b.started_at));
  autoTable(doc, {
    startY: 33,
    head: [["#", "Név", "Vizsga", "Kezdés", "Befejezés", "Idő", "Megv.", "Pont", "Max.", "%", "Minősítés"]],
    body: sorted.map((a, i) => [i + 1, a.name, examName(a.exam), dt(a.started_at), dt(a.finished_at), dur(a.duration_s), a.answered,
      pts(a.score), pts(a.max_score), pct(a.percent), verdict(a)]),
    styles: { font: "DejaVu", fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [38, 42, 61], textColor: [244, 241, 230], font: "DejaVu", fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 241, 230] },
    didParseCell: (d: any) => {
      if (d.section === "body" && d.column.index === 10) {
        const v = String(d.cell.raw);
        if (v === "Megfelelt") d.cell.styles.textColor = [61, 67, 34];
        else if (v === "Nem felelt meg") d.cell.styles.textColor = [124, 39, 22];
        d.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: 14, right: 14 },
  });
  if (qstats.length) {
    doc.addPage();
    doc.setFont("DejaVu", "bold"); doc.setFontSize(14); doc.setTextColor(38, 42, 61);
    doc.text("Kérdésstatisztika (a legnehezebbektől)", 14, 16);
    autoTable(doc, {
      startY: 21,
      head: [["Sz.", "Vizsga", "Kérdés", "Feltett", "Átlagos teljesítmény"]],
      body: qstats.map((x) => [x.id, examName(x.exam), x.text.replace(/\n/g, " ").slice(0, 180), x.asked, pct(x.pct)]),
      styles: { font: "DejaVu", fontSize: 8, cellPadding: 1.8 },
      headStyles: { fillColor: [38, 42, 61], textColor: [244, 241, 230], font: "DejaVu", fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 24 }, 3: { cellWidth: 18 }, 4: { cellWidth: 38 } },
      alternateRowStyles: { fillColor: [244, 241, 230] },
      margin: { left: 14, right: 14 },
    });
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(135, 135, 135);
    doc.text(`${i} / ${n}`, 283, 203, { align: "right" });
  }
  doc.save(`${base(ex)}.pdf`);
}
