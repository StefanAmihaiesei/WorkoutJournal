import { useState } from "react";
import { api } from "../journal";

type Analysis = {
  ai: boolean;
  sessions: number;
  explanation: string;
  suggestion: string;
};

export default function Coach({ id, mode, title, compact }: { id: number; mode: string; title: string; compact?: boolean }) {
  const [analysis, setAnalysis] = useState<Analysis>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function analyze() {
    setBusy(true);
    setError("");
    try {
      setAnalysis(await api<Analysis>(`exercises/${id}/analysis?mode=${mode}`, "POST",
        undefined, AbortSignal.timeout(50_000)));
    } catch {
      setError("Analiza nu a putut fi încărcată. Verifică sesiunea și încearcă din nou.");
    } finally {
      setBusy(false);
    }
  }

  if (compact && !analysis && !error) {
    return (
      <button type="button" className="btn-ghost" disabled={busy} onClick={analyze}>
        {busy ? "Se analizează…" : "Analiză AI · Vezi sugestia"}
      </button>
    );
  }

  return (
    <section className="analysis-panel coach" aria-label="Analiză AI">
      <div className="section-bar">
        <span className="mono-label">{analysis && !analysis.ai ? "REZUMAT LOCAL" : "ANALIZĂ AI · QWEN3"}</span>
        <span className="mono-label">{analysis ? `${analysis.sessions} ${analysis.sessions === 1 ? "ȘEDINȚĂ" : "ȘEDINȚE"}` : "PE DISPOZITIV"}</span>
      </div>
      <div className="analysis-body" aria-live="polite">
        {!analysis && <p className="analysis-secondary">Vezi ce s-a schimbat la {title} și ce poți încerca data viitoare. Modelul compară până la 12 ședințe recente în acest mod de notare.</p>}
        {analysis && <>
          <p className="analysis-primary">{analysis.explanation}</p>
          <span className="mono-label coach-target">URMĂTOAREA ȘEDINȚĂ</span>
          <p>{analysis.suggestion}</p>
          {!analysis.ai && <p className="analysis-secondary">Modelul local este ocupat sau indisponibil. Vezi comparația calculată fără AI.</p>}
        </>}
        {error && <p role="alert">{error}</p>}
        {!analysis?.ai && <button type="button" className="btn-accent" disabled={busy} onClick={analyze}>
          {busy ? "Se analizează…" : analysis || error ? "Reîncearcă analiza AI" : "Analizează progresul"}
        </button>}
      </div>
    </section>
  );
}
