"use client";

import { unlockBoxesViaLan } from "@/lib/esp32-client";
import { useEffect, useState } from "react";
import CsvExportButton from "@/app/admin/_components/CsvExportButton";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

interface RentalWithRelations {
  id: number;
  quantity: number;
  borrowedAt: string;
  returnedAt: string | null;
  user: { name: string; employeeId: string };
  tool: { name: string; boxId: number };
}

export default function HistoryPage() {
  const [rentals, setRentals] = useState<RentalWithRelations[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  // 履歴を一度でも受け取ったか（読み込み中に「ありません」と出さないため）
  const [loaded, setLoaded] = useState(false);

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
      alert(data.message ?? "返却に失敗しました。");
      return;
    }

    // 返却記録が完了したら、同一LAN内の端末からESP32へ直接解錠リクエスト
    const unlockResult = await unlockBoxesViaLan([{ id: boxId, quantity: 1 }]);

    if (!unlockResult.success) {
      alert(unlockResult.message ?? "解錠に失敗しました。");
      return;
    }

    alert(
      "扉が開きました。工具を戻して閉じてください(8秒後に自動施錠されます)",
    );

    await load();
  };

  return (
    <main className="container-app max-w-5xl py-8">
      {/* back-link: 管理画面内で開いたときは globals.css で隠す（サイドバーがあるため） */}
      <div className="back-link mb-6">
        <Link
          href="/"
          className="text-muted hover:text-foreground inline-flex items-center gap-2 text-sm"
        >
          <FontAwesomeIcon icon={faArrowLeft} />
          トップへ戻る
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">貸出履歴</h1>
          <p className="page-desc">
            返却操作は、社員本人がQRコードでログインした画面から行ってください。
            {isAdmin && "（管理者としてログイン中のため、代理返却も可能です）"}
          </p>
        </div>
        {isAdmin && (
          <div className="skin">
            <CsvExportButton
              endpoint="/api/admin/rentals/export"
              label="貸出履歴をCSVで出力"
            />
          </div>
        )}
      </div>

      <div className="table-wrap">
        <table className="table-app">
          <thead>
            <tr>
              <th>工具</th>
              <th>借りた人</th>
              <th>数量</th>
              <th>貸出日時</th>
              <th>状態</th>
              {isAdmin && <th></th>}
            </tr>
          </thead>

          <tbody>
            {rentals.map((rental) => (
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
                  {new Date(rental.borrowedAt).toLocaleString("ja-JP")}
                </td>
                <td>
                  {rental.returnedAt ? (
                    <span className="badge badge-muted">返却済み</span>
                  ) : (
                    <span className="badge badge-out">貸出中</span>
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
                        代理返却
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}

            {rentals.length === 0 && (
              <tr>
                <td
                  colSpan={isAdmin ? 6 : 5}
                  className="text-muted py-12 text-center"
                >
                  {loaded ? (
                    "貸出履歴がありません。"
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className="spinner" />
                      読み込み中...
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
