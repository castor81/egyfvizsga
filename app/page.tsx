"use client";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/api";
import type { Payload } from "@/lib/types";
import Login from "@/components/Login";
import Exam from "@/components/Exam";
import ResultView from "@/components/Result";

export default function Page() {
  const [p, setP] = useState<Payload | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try { setResumeId(localStorage.getItem("egyf_attempt")); } catch {}
    setReady(true);
  }, []);

  async function resume() {
    if (!resumeId) return;
    setMsg("");
    try {
      const r = await rpc<Payload>("egyf_resume", { p_id: resumeId });
      setP(r);
    } catch {
      try { localStorage.removeItem("egyf_attempt"); } catch {}
      setResumeId(null); setMsg("A korábbi teszt nem található.");
    }
  }
  function leave() {
    try { localStorage.removeItem("egyf_attempt"); } catch {}
    setP(null); setResumeId(null);
  }

  if (!ready) return null;
  if (p && p.status === "finished" && p.result) return <ResultView p={p} onNew={leave} />;
  if (p) return <Exam key={p.attempt_id} p={p} onFinished={(r) => setP(r)} />;
  return (
    <>
      <Login onStart={setP} resumeId={resumeId} onResume={resume} />
      {msg && <div className="footer">{msg}</div>}
    </>
  );
}
