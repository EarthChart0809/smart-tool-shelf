"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBoxesStacked,
  faDoorOpen,
  faTriangleExclamation,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import ShelfViewer from "@/app/_components/shelf/ShelfViewer";
import { useDrawerStates } from "@/app/_components/shelf/useDrawerStates";
import { useApiError, useT, type MessageKey } from "@/lib/i18n/client";

interface Tool {
  id: number;
  name: string;
  stock: number;
  boxId: number;
  lifeLimit: number;
  useCount: number;
}

type DrawerIssue = "open" | "outOfStock" | "replacementSoon";

const DRAWER_ISSUE_LABELS: Record<DrawerIssue, MessageKey> = {
  open: "shelf.issueOpen",
  outOfStock: "shelf.issueOutOfStock",
  replacementSoon: "shelf.issueReplacementSoon",
};

// これ以上開いたままなら「開いたまま」として要確認にする（分）
const OPEN_WARN_MINUTES = 5;

// 開いた時刻から今までの経過（分）。閉まっている・時刻が無いときは null
function openMinutes(openedAt: string | null | undefined) {
  if (!openedAt) return null;
  return Math.max(0, Math.floor((Date.now() - Date.parse(openedAt)) / 60000));
}

// 交換が近いとみなす使用回数の割合（工具管理・ダッシュボードの色分けと同じ 90%）
const LIFE_WARN_RATIO = 0.9;

export default function AdminShelfPage() {
  const t = useT();
  const apiError = useApiError();
  const { states, openedAt, online, loaded } = useDrawerStates();
  const [tools, setTools] = useState<Tool[]>([]);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      const response = await fetch("/api/admin/tools");
      const data = await response.json();

      if (!response.ok) {
        setError(apiError(response.status, data));
        return;
      }

      setTools(data);
    };

    load();
  }, [apiError]);

  // 引き出しの一覧 = 工具が入っている引き出し + センサーが報告している引き出し
  const drawerIds = Array.from(
    new Set([
      ...tools.map((tool) => tool.boxId),
      ...Object.keys(states).map(Number),
    ]),
  ).sort((a, b) => a - b);

  const drawers = drawerIds.map((id) => {
    const inDrawer = tools.filter((tool) => tool.boxId === id);
    const issues: DrawerIssue[] = [];
    const minutes = states[id] ? openMinutes(openedAt[id]) : null;
    if (minutes !== null && minutes >= OPEN_WARN_MINUTES) issues.push("open");
    if (inDrawer.some((tool) => tool.stock <= 0)) issues.push("outOfStock");
    if (
      inDrawer.some((tool) => tool.useCount >= tool.lifeLimit * LIFE_WARN_RATIO)
    )
      issues.push("replacementSoon");
    return { id, tools: inDrawer, isOpen: !!states[id], minutes, issues };
  });

  const openCount = drawers.filter((drawer) => drawer.isOpen).length;
  const attention = drawers.filter((drawer) => drawer.issues.length > 0);

  // 選んだ引き出しがあればそれだけ、なければ要確認の引き出しを赤く光らせる
  const highlightIds =
    selectedId !== null ? [selectedId] : attention.map((drawer) => drawer.id);

  return (
    <main className="container-app max-w-6xl py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">{t("shelf.title")}</h1>
          <p className="page-desc">{t("shelf.description")}</p>
        </div>
        {loaded && (
          <span className={`badge ${online ? "badge-ok" : "badge-out"}`}>
            {online
              ? t("shelf.sensorConnected")
              : t("shelf.sensorDisconnected")}
          </span>
        )}
      </div>

      {error && <p className="banner banner-error mt-6">{error}</p>}

      {loaded && !online && (
        <p className="banner banner-warn mt-6">
          <FontAwesomeIcon icon={faTriangleExclamation} />
          {t("shelf.sensorStaleWarning", { seconds: 30 })}
        </p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={faBoxesStacked}
          label={t("shelf.statDrawers")}
          value={drawers.length}
          unit={t("shelf.unit")}
        />
        <StatCard
          icon={faDoorOpen}
          label={t("shelf.statOpen")}
          value={openCount}
          unit={t("shelf.unit")}
          alert={openCount > 0}
        />
        <StatCard
          icon={faTriangleExclamation}
          label={t("shelf.statNeedsAttention")}
          value={attention.length}
          unit={t("shelf.unit")}
          alert={attention.length > 0}
        />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="panel">
          <div className="panel-head">
            <h2 className="section-title">{t("shelf.viewerTitle")}</h2>
            <span className="text-muted text-xs">
              {t("shelf.viewerInstructions")}
            </span>
          </div>
          <div className="p-2">
            <ShelfViewer
              className="h-[320px] w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--surface-2)] lg:h-[480px]"
              drawerStates={states}
              highlightIds={highlightIds}
            />
          </div>
          <p className="text-muted px-5 pb-3 text-xs">
            {selectedId !== null
              ? t("shelf.highlightSelected", { id: selectedId })
              : t("shelf.highlightAttention")}
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="section-title">
              {t("shelf.drawer")}
              <span className="count">{drawers.length}</span>
            </h2>
            {selectedId !== null && (
              <button onClick={() => setSelectedId(null)} className="text-link">
                {t("shelf.clearSelection")}
              </button>
            )}
          </div>

          {drawers.length === 0 && (
            <p className="panel-body text-muted text-sm">
              {loaded ? t("shelf.noDrawers") : t("common.loading")}
            </p>
          )}

          <ul>
            {drawers.map((drawer) => (
              <li key={drawer.id}>
                <button
                  onClick={() =>
                    setSelectedId(selectedId === drawer.id ? null : drawer.id)
                  }
                  aria-pressed={selectedId === drawer.id}
                  className={`panel-row flex w-full items-start gap-3 text-left ${
                    selectedId === drawer.id ? "bg-[var(--brand-soft)]" : ""
                  }`}
                >
                  <span
                    className={`grid h-9 w-9 flex-none place-items-center rounded-[var(--radius-sm)] font-bold tabular-nums ${
                      drawer.issues.length > 0
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface-2)] text-[var(--foreground)]"
                    }`}
                  >
                    {drawer.id}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">
                        {t("shelf.drawerWithId", { id: drawer.id })}
                      </span>
                      <span
                        className={`badge ${
                          drawer.issues.includes("open")
                            ? "badge-out"
                            : drawer.isOpen
                              ? "badge-warn"
                              : "badge-muted"
                        }`}
                      >
                        {!drawer.isOpen
                          ? t("shelf.closed")
                          : drawer.minutes === null
                            ? t("shelf.open")
                            : drawer.issues.includes("open")
                              ? t("shelf.openTooLong", {
                                  minutes: drawer.minutes,
                                })
                              : t("shelf.openFor", { minutes: drawer.minutes })}
                      </span>
                      {drawer.issues
                        .filter((issue) => issue !== "open")
                        .map((issue) => (
                          <span key={issue} className="badge badge-out">
                            {t(DRAWER_ISSUE_LABELS[issue])}
                          </span>
                        ))}
                    </span>
                    <span className="text-muted mt-1 block text-xs">
                      {drawer.tools.length > 0
                        ? drawer.tools
                            .map((tool) =>
                              t("shelf.toolStock", {
                                name: tool.name,
                                stock: tool.stock,
                              }),
                            )
                            .join(t("shelf.listSeparator"))
                        : t("shelf.noTools")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  unit,
  alert = false,
}: {
  icon: IconDefinition;
  label: string;
  value: number;
  unit: string;
  alert?: boolean;
}) {
  return (
    <div className={`stat ${alert ? "stat-alert" : ""}`}>
      <span
        className={`icon-tile h-12 w-12 ${alert ? "" : "icon-tile-neutral"}`}
      >
        <FontAwesomeIcon icon={icon} />
      </span>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">
          {value}
          <span className="stat-unit">{unit}</span>
        </p>
      </div>
    </div>
  );
}
