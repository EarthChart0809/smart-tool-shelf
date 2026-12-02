"use client";

import { useState } from "react";
import { useApiError, useI18n, useT } from "@/lib/i18n/client";

export default function AiAnalysisPanel() {
  const t = useT();
  const apiError = useApiError();
  const { locale } = useI18n();

  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleAnalyze = async () => {
    setLoading(true);
    setError("");
    setAnalysis("");

    try {
      const response = await fetch("/api/admin/ai-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });

      const data = await response.json();

      if (!data.success) {
        setError(apiError(response.status, data));
        return;
      }

      setAnalysis(data.analysis);
    } catch {
      setError(t("errors.network"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mb-8 rounded-lg border bg-white p-5 shadow">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">{t("aiAnalysis.title")}</h2>

        <button
          onClick={handleAnalyze}
          disabled={loading}
          className="rounded bg-purple-700 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {loading ? t("aiAnalysis.running") : t("aiAnalysis.run")}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {analysis && (
        <div className="rounded bg-purple-50 p-4 text-sm leading-relaxed whitespace-pre-wrap">
          {analysis}
        </div>
      )}

      {!analysis && !error && !loading && (
        <p className="text-sm text-gray-500">
          {t("aiAnalysis.description")}
        </p>
      )}
    </section>
  );
}
