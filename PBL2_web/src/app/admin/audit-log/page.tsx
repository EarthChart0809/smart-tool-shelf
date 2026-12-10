"use client";

import { useEffect, useState } from "react";
import { useI18n, useT, type MessageKey } from "@/lib/i18n/client";
import { LOCALE_DATE_TAGS } from "@/lib/i18n/config";

interface Log {
  id: number;
  actorType: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
  createdAt: string;
}

const ACTION_LABELS: Record<string, MessageKey> = {
  RENTAL_CREATE: "auditLog.action.RENTAL_CREATE",
  RENTAL_RETURN: "auditLog.action.RENTAL_RETURN",
  USER_CREATE: "auditLog.action.USER_CREATE",
  USER_BULK_IMPORT: "auditLog.action.USER_BULK_IMPORT",
  TOOL_CREATE: "auditLog.action.TOOL_CREATE",
  TOOL_UPDATE: "auditLog.action.TOOL_UPDATE",
  TOOL_DELETE: "auditLog.action.TOOL_DELETE",
  TOOL_REPLACE: "auditLog.action.TOOL_REPLACE",
  TOOL_BULK_IMPORT: "auditLog.action.TOOL_BULK_IMPORT",
  ADMIN_INVITE: "auditLog.action.ADMIN_INVITE",
  ADMIN_DELETE: "auditLog.action.ADMIN_DELETE",
  ALERT_SETTINGS_UPDATE: "auditLog.action.ALERT_SETTINGS_UPDATE",
};

export default function AuditLogPage() {
  const t = useT();
  const { locale } = useI18n();

  const [logs, setLogs] = useState<Log[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  // ログを一度でも受け取ったか（読み込み中に「ありません」と出さないため）
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    load();
  }, [actionFilter]);

  const load = async () => {
    const query = actionFilter ? `?action=${actionFilter}` : "";
    const response = await fetch(`/api/admin/audit-log${query}`);
    const data = await response.json();
    setLoaded(true);

    if (response.ok) {
      setLogs(data);
    }
  };

  return (
    <main className="container-app max-w-5xl py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">{t("auditLog.title")}</h1>
          <p className="page-desc">{t("auditLog.description")}</p>
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="select"
          aria-label={t("auditLog.actionFilter")}
        >
          <option value="">{t("auditLog.allActions")}</option>
          {Object.entries(ACTION_LABELS).map(([key, messageKey]) => (
            <option key={key} value={key}>
              {t(messageKey)}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table className="table-app">
          <thead>
            <tr>
              <th>{t("auditLog.timestamp")}</th>
              <th>{t("auditLog.actor")}</th>
              <th>{t("auditLog.operation")}</th>
              <th>{t("auditLog.details")}</th>
            </tr>
          </thead>

          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td className="text-muted whitespace-nowrap tabular-nums">
                  {new Date(log.createdAt).toLocaleString(
                    LOCALE_DATE_TAGS[locale],
                  )}
                </td>
                <td className="whitespace-nowrap">
                  <span className="font-bold">{log.actorName}</span>
                  <span className="badge badge-muted ml-2">
                    {log.actorType === "ADMIN"
                      ? t("auditLog.actorAdmin")
                      : t("auditLog.actorEmployee")}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {ACTION_LABELS[log.action]
                    ? t(ACTION_LABELS[log.action])
                    : log.action}
                </td>
                <td className="text-muted text-xs">
                  {log.detail && (
                    <pre className="font-sans whitespace-pre-wrap">
                      {JSON.stringify(JSON.parse(log.detail), null, 0)}
                    </pre>
                  )}
                </td>
              </tr>
            ))}

            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="text-muted py-10 text-center">
                  {loaded ? (
                    t("auditLog.empty")
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className="spinner" />
                      {t("common.loading")}
                    </span>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
