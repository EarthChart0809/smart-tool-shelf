"use client";

import { useId, useRef, useState } from "react";
import CsvExportButton from "@/app/admin/_components/CsvExportButton";
import { useApiError, useT } from "@/lib/i18n/client";

interface Props {
  importEndpoint: string;
  exportEndpoint: string;
  templateHeaders: string[];
  templateFileName: string;
  description: string;
  onComplete: () => void;
}

export default function CsvUploader({
  importEndpoint,
  exportEndpoint,
  templateHeaders,
  templateFileName,
  description,
  onComplete,
}: Props) {
  const t = useT();
  const apiError = useApiError();
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    createdCount: number;
    errors: string[];
  } | null>(null);
  const [error, setError] = useState("");

  const handleFile = async (file: File) => {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const csv = await file.text();

      const response = await fetch(importEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });

      const data = await response.json();

      if (!data.success) {
        setError(apiError(response.status, data));
        return;
      }

      setResult({ createdCount: data.createdCount, errors: data.errors });
      onComplete();
    } catch {
      setError(t("csvUploader.fileReadFailed"));
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const downloadTemplate = () => {
    const csv = "\uFEFF" + templateHeaders.join(",") + "\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = templateFileName;
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="mb-8 rounded-lg border bg-white p-5 shadow">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">{t("csvUploader.title")}</h2>

        <div className="flex items-center gap-3">
          <button
            onClick={downloadTemplate}
            className="text-sm text-blue-700 underline"
          >
            {t("csvUploader.downloadTemplate")}
          </button>

          <CsvExportButton
            endpoint={exportEndpoint}
            label={t("csvUploader.exportCurrent")}
            exportingLabel={t("csvUploader.exporting")}
            errorLabel={t("csvUploader.exportFailed")}
          />
        </div>
      </div>

      <p className="mb-3 text-sm text-gray-500">{description}</p>

      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          aria-controls={fileInputId}
          className="btn btn-outline btn-sm"
        >
          {t("csvUploader.chooseFile")}
        </button>
        <input
          id={fileInputId}
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
          className="hidden"
        />
      </div>

      {loading && (
        <p className="mt-3 text-sm text-gray-500">
          {t("csvUploader.importing")}
        </p>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      {result && (
        <div className="mt-3 text-sm">
          <p className="text-green-700">
            {t("csvUploader.registeredCount", {
              count: result.createdCount,
            })}
          </p>

          {result.errors.length > 0 && (
            <div className="mt-2 rounded bg-orange-50 p-3">
              <p className="mb-1 font-bold text-orange-700">
                {t("csvUploader.skippedRows", {
                  count: result.errors.length,
                })}
              </p>
              <ul className="space-y-1 text-orange-800">
                {result.errors.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
