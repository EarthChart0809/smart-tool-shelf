"use client";

import { unlockBoxesViaLan } from "@/lib/esp32-client";
import { useEffect, useState } from "react";
import CsvExportButton from "@/app/admin/_components/CsvExportButton";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { useI18n, useT, type MessageKey } from "@/lib/i18n/client";
import { LOCALE_DATE_TAGS } from "@/lib/i18n/config";

interface RentalWithRelations {
  id: number;
  quantity: number;
  borrowedAt: string;
  returnedAt: string | null;
  user: { name: string; employeeId: string };
  tool: { name: string; boxId: number };
}

export default function HistoryPage() {
  const { locale, messages } = useI18n();
  const t = useT();
  const translate = (key: MessageKey, japaneseFallback: string) =>
    messages[key] ? t(key) : japaneseFallback;
  const [rentals, setRentals] = useState<RentalWithRelations[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  // 履歴を一度でも受け取ったか（読み込み中に「ありません」と出さないため）
  const [loaded, setLoaded] = useState(false);
  // 絞り込み（空文字 = すべて）
  const [toolFilter, setToolFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "out" | "returned">("");

  useEffect(() => {
    load();
    checkAdmin();
  }, []);

  const load = async () => {
    const response = await fetch("/api/rentals");
    const data = await response.json();
    setRentals(data);
    setLoaded(true);
  };

  const checkAdmin = async () => {
    const response = await fetch("/api/admin/me");
    const data = await response.json();
    setIsAdmin(data.isAdmin);
  };

  const handleAdminReturn = async (rentalId: number, boxId: number) => {
    // userIdを付けずに送る = 管理者による代理返却(サーバー側でSupabaseログインを検証)
    const response = await fetch("/api/rentals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rentalId }),
    });

    const data = await response.json();

    if (!data.success) {
      alert(
        data.message ??
          translate("history.returnFailed", "返却に失敗しました。"),
      );
      return;
    }

    // 返却記録が完了したら、同一LAN内の端末からESP32へ直接解錠リクエスト
    const unlockResult = await unlockBoxesViaLan([{ id: boxId, quantity: 1 }]);

    if (!unlockResult.success) {
      alert(
        unlockResult.message ??
          translate("history.unlockFailed", "解錠に失敗しました。"),
      );
      return;
    }

    alert(
      translate(
        "history.unlockSuccess",
        "扉が開きました。工具を戻して閉じてください(8秒後に自動施錠されます)",
      ),
    );

    await load();
  };

  // 絞り込みの選択肢は、読み込んだ履歴に出てくる工具名・氏名から作る
  const toolNames = Array.from(new Set(rentals.map((r) => r.tool.name))).sort();
  const userNames = Array.from(new Set(rentals.map((r) => r.user.name))).sort();

  const filtered = rentals.filter(
    (r) =>
      (!toolFilter || r.tool.name === toolFilter) &&
      (!userFilter || r.user.name === userFilter) &&
      (!statusFilter ||
        (statusFilter === "out" ? !r.returnedAt : !!r.returnedAt)),
  );
  const filtering = !!(toolFilter || userFilter || statusFilter);
  const totalQuantity = filtered.reduce((sum, r) => sum + r.quantity, 0);

  return (
    <main className="container-app max-w-5xl py-8">
      {/* back-link: 管理画面内で開いたときは globals.css で隠す（サイドバーがあるため） */}
      <div className="back-link mb-6">
        <Link
          href="/"
          className="text-muted hover:text-foreground inline-flex items-center gap-2 text-sm"
        >
          <FontAwesomeIcon icon={faArrowLeft} />
          {translate("history.backHome", "トップへ戻る")}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">
            {translate("history.title", "貸出履歴")}
          </h1>
          <p className="page-desc">
            {translate(
              "history.description",
              "返却操作は、社員本人がQRコードでログインした画面から行ってください。",
            )}
            {isAdmin &&
              translate(
                "history.adminReturnNote",
                "（管理者としてログイン中のため、代理返却も可能です）",
              )}
          </p>
        </div>
        {isAdmin && (
          <div className="skin">
            <CsvExportButton
              endpoint="/api/admin/rentals/export"
              label={translate("history.exportCsv", "貸出履歴をCSVで出力")}
              exportingLabel={translate("csvUploader.exporting", "出力中...")}
              errorLabel={translate(
                "csvUploader.exportFailed",
                "エクスポートに失敗しました。",
              )}
            />
          </div>
        )}
      </div>

      {/* 絞り込み */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label">{translate("history.tool", "工具")}</label>
          <select
            value={toolFilter}
            onChange={(e) => setToolFilter(e.target.value)}
            className="select"
          >
            <option value="">
              {translate("history.allTools", "すべての工具")}
            </option>
            {toolNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">
            {translate("history.borrower", "借りた人")}
          </label>
          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className="select"
          >
            <option value="">
              {translate("history.allBorrowers", "すべての人")}
            </option>
            {userNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{translate("history.status", "状態")}</label>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "" | "out" | "returned")
            }
            className="select"
          >
            <option value="">
              {translate("history.allStatuses", "すべて")}
            </option>
            <option value="out">
              {translate("history.borrowed", "貸出中")}
            </option>
            <option value="returned">
              {translate("history.returned", "返却済み")}
            </option>
          </select>
        </div>
        {filtering && (
          <button
            onClick={() => {
              setToolFilter("");
              setUserFilter("");
              setStatusFilter("");
            }}
            className="text-link mb-2"
          >
            {translate("history.clearFilters", "条件をクリア")}
          </button>
        )}
        {loaded && (
          <p className="text-muted mb-2 ml-auto text-sm">
            {messages["history.filterSummary"]
              ? t("history.filterSummary", {
                  count: filtered.length,
                  total: totalQuantity,
                })
              : `${filtered.length}件（数量の合計 ${totalQuantity}）`}
          </p>
        )}
      </div>

      <div className="table-wrap">
        <table className="table-app">
          <thead>
            <tr>
              <th>{translate("history.tool", "工具")}</th>
              <th>{translate("history.borrower", "借りた人")}</th>
              <th>{translate("history.quantity", "数量")}</th>
              <th>{translate("history.borrowedAt", "貸出日時")}</th>
              <th>{translate("history.status", "状態")}</th>
              {isAdmin && <th></th>}
            </tr>
          </thead>

          <tbody>
            {filtered.map((rental) => (
              <tr key={rental.id}>
                <td className="font-bold">{rental.tool.name}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <span className="avatar avatar-neutral h-7 w-7 text-xs">
                      {rental.user.name?.charAt(0) ?? "?"}
                    </span>
                    {rental.user.name}
                  </span>
                </td>
                <td>{rental.quantity}</td>
                <td className="text-muted">
                  {new Date(rental.borrowedAt).toLocaleString(
                    LOCALE_DATE_TAGS[locale],
                  )}
                </td>
                <td>
                  {rental.returnedAt ? (
                    <span className="badge badge-muted">
                      {translate("history.returned", "返却済み")}
                    </span>
                  ) : (
                    <span className="badge badge-out">
                      {translate("history.borrowed", "貸出中")}
                    </span>
                  )}
                </td>
                {isAdmin && (
                  <td className="text-right">
                    {!rental.returnedAt && (
                      <button
                        onClick={() =>
                          handleAdminReturn(rental.id, rental.tool.boxId)
                        }
                        className="btn btn-outline btn-sm"
                      >
                        {translate("history.adminReturn", "代理返却")}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={isAdmin ? 6 : 5}
                  className="text-muted py-12 text-center"
                >
                  {loaded ? (
                    filtering ? (
                      translate(
                        "history.noMatch",
                        "条件に合う履歴がありません。",
                      )
                    ) : (
                      translate("history.empty", "貸出履歴がありません。")
                    )
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className="spinner" />
                      {translate("common.loading", "読み込み中...")}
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
