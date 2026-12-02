"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faRotate,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import CsvUploader from "@/app/admin/_components/CsvUploader";
import { useApiError, useT } from "@/lib/i18n/client";

interface Tool {
  id: number;
  name: string;
  stock: number;
  boxId: number;
  lifeLimit: number;
  useCount: number;
}

export default function AdminToolsPage() {
  const t = useT();
  const apiError = useApiError();

  const [tools, setTools] = useState<Tool[]>([]);
  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [boxId, setBoxId] = useState("");
  const [lifeLimit, setLifeLimit] = useState("200");
  const [error, setError] = useState("");
  // 一覧を一度でも受け取ったか（読み込み中に「登録されていません」と出さないため）
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    load();
  }, [apiError]);

  const load = async () => {
    const response = await fetch("/api/admin/tools");
    const data = await response.json();
    setLoaded(true);

    if (!response.ok) {
      setError(apiError(response.status, data));
      return;
    }

    setTools(data);
  };

  const handleAdd = async () => {
    setError("");

    const response = await fetch("/api/admin/tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, stock, boxId, lifeLimit }),
    });

    const data = await response.json();

    if (!data.success) {
      setError(apiError(response.status, data));
      return;
    }

    setName("");
    setStock("");
    setBoxId("");
    setLifeLimit("200");
    await load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm(t("tools.confirmDelete"))) return;

    const response = await fetch(`/api/admin/tools/${id}`, {
      method: "DELETE",
    });

    const data = await response.json();

    if (!data.success) {
      setError(apiError(response.status, data));
      return;
    }

    await load();
  };

  const handleStockChange = async (id: number, stock: number) => {
    await fetch(`/api/admin/tools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stock }),
    });

    await load();
  };

  const handleLifeLimitChange = async (id: number, lifeLimit: number) => {
    await fetch(`/api/admin/tools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lifeLimit }),
    });

    await load();
  };

  const handleReplace = async (id: number, name: string) => {
    if (!confirm(t("tools.confirmReplace", { name }))) return;

    await fetch(`/api/admin/tools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ replace: true }),
    });

    await load();
  };

  return (
    <main className="container-app max-w-5xl py-8">
      <div>
        <h1 className="page-title">{t("tools.title")}</h1>
        <p className="page-desc">{t("tools.description")}</p>
      </div>

      {/* 新規追加フォーム */}
      <section className="panel mt-6">
        <div className="panel-head">
          <h2 className="section-title">{t("tools.addTitle")}</h2>
        </div>
        <div className="panel-body grid gap-3 sm:grid-cols-[1fr_6rem_6rem_auto] sm:items-end">
          <div>
            <label className="label">{t("tools.name")}</label>
            <input
              className="input"
              placeholder={t("tools.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t("tools.stockCount")}</label>
            <input
              className="input"
              placeholder="0"
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </div>
          <div>
            <label className="label">{t("tools.boxId")}</label>
            <input
              className="input"
              placeholder="1"
              type="number"
              value={boxId}
              onChange={(e) => setBoxId(e.target.value)}
            />
          </div>
          <button onClick={handleAdd} className="btn btn-primary">
            <FontAwesomeIcon icon={faPlus} />
            {t("tools.add")}
          </button>
        </div>
      </section>

      <div className="mt-5">
        <div className="skin">
          <CsvUploader
            importEndpoint="/api/admin/tools/bulk"
            exportEndpoint="/api/admin/tools/export"
            templateHeaders={["name", "stock", "boxId", "lifeLimit"]}
            templateFileName={t("tools.csvTemplateFileName")}
            description={t("tools.csvDescription")}
            onComplete={load}
          />
        </div>
      </div>

      {error && <p className="banner banner-error mb-4">{error}</p>}

      {/* 工具リスト */}
      <section className="panel">
        <div className="panel-head">
          <h2 className="section-title">
            {t("tools.listTitle")}
            <span className="count">{tools.length}</span>
          </h2>
        </div>

        {tools.map((tool) => (
          <div
            key={tool.id}
            className="panel-row flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
              <div className="min-w-0 sm:w-40">
                <p className="truncate font-bold">{tool.name}</p>
                <p className="text-muted text-xs">
                  {t("tools.boxIdDisplay", { id: tool.boxId })}
                </p>
              </div>
              <LifeMeter
                useCount={tool.useCount}
                lifeLimit={tool.lifeLimit}
                t={t}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-muted text-sm">{t("tools.stock")}</label>
              <input
                type="number"
                defaultValue={tool.stock}
                className="input input-sm w-16 text-center"
                onBlur={(e) =>
                  handleStockChange(tool.id, Number(e.target.value))
                }
              />

              <label className="text-muted ml-2 text-sm">
                {t("tools.lifeLimit")}
              </label>
              <input
                type="number"
                defaultValue={tool.lifeLimit}
                className="input input-sm w-20 text-center"
                onBlur={(e) =>
                  handleLifeLimitChange(tool.id, Number(e.target.value))
                }
              />

              <button
                onClick={() => handleReplace(tool.id, tool.name)}
                className="btn btn-outline btn-sm ml-2"
              >
                <FontAwesomeIcon icon={faRotate} />
                {t("tools.replace")}
              </button>

              <button
                onClick={() => handleDelete(tool.id)}
                className="btn btn-danger btn-sm"
              >
                <FontAwesomeIcon icon={faTrashCan} />
                {t("tools.delete")}
              </button>
            </div>
          </div>
        ))}

        {tools.length === 0 && (
          <p className="panel-body text-muted flex items-center justify-center gap-2 text-sm">
            {loaded ? (
              t("tools.empty")
            ) : (
              <>
                <span className="spinner" />
                {t("common.loading")}
              </>
            )}
          </p>
        )}
      </section>
    </main>
  );
}

function lifeColor(useCount: number, lifeLimit: number) {
  const percent = (useCount / lifeLimit) * 100;
  return percent >= 90
    ? "var(--brand)"
    : percent >= 70
      ? "var(--warn)"
      : "var(--ok)";
}

function LifeMeter({
  useCount,
  lifeLimit,
  t,
}: {
  useCount: number;
  lifeLimit: number;
  t: ReturnType<typeof useT>;
}) {
  const percent = Math.min((useCount / lifeLimit) * 100, 100);
  const remaining = Math.max(lifeLimit - useCount, 0);
  const color = lifeColor(useCount, lifeLimit);

  return (
    <div className="w-full sm:w-44">
      <div className="text-muted mb-1 flex justify-between text-xs">
        <span>
          {t("dashboard.lifeUseCount", { used: useCount, limit: lifeLimit })}
        </span>
        <span style={percent >= 90 ? { color } : undefined}>
          {percent >= 100
            ? t("dashboard.replaceRecommended")
            : t("dashboard.remainingUses", { count: remaining })}
        </span>
      </div>
      <div className="meter">
        <div
          className="meter-fill"
          style={{ width: `${percent}%`, background: color }}
        />
      </div>
    </div>
  );
}
