"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import QrBulkDownload from "@/app/admin/_components/QrBulkDownload";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint, faUserPlus } from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/lib/i18n/client";

interface User {
  id: number;
  employeeId: string;
  name: string;
}

export default function UsersPage() {
  const t = useT();
  const [users, setUsers] = useState<User[]>([]);
  const [qrCodes, setQrCodes] = useState<Record<number, string>>({});
  // 一覧を一度でも受け取ったか（読み込み中に「登録されていません」と出さないため）
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    const response = await fetch("/api/users");
    const data = await response.json();

    setUsers(data);
    setLoaded(true);

    const qrMap: Record<number, string> = {};

    for (const user of data) {
      qrMap[user.id] = await QRCode.toDataURL(user.employeeId);
    }

    setQrCodes(qrMap);
  };

  return (
    <main className="container-app max-w-5xl py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">{t("users.title")}</h1>
          <p className="page-desc">{t("users.description")}</p>
        </div>
        <Link href="/admin/users/new" className="btn btn-primary">
          <FontAwesomeIcon icon={faUserPlus} />
          {t("users.register")}
        </Link>
      </div>

      <section className="panel mt-6">
        <div className="panel-head">
          <h2 className="section-title">{t("users.qrBulkExportTitle")}</h2>
        </div>
        <div className="panel-body flex flex-wrap items-start gap-3">
          <div className="skin">
            <QrBulkDownload users={users} />
          </div>
          <Link href="/admin/users/print" className="btn btn-outline btn-sm">
            <FontAwesomeIcon icon={faPrint} />
            {t("users.openPrintPage")}
          </Link>
        </div>
      </section>

      <h2 className="section-title mt-8 mb-3">
        {t("users.listTitle")}
        <span className="count">{users.length}</span>
      </h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((user) => (
          <div
            key={user.id}
            className="card card-interactive card-pad text-center"
          >
            <span className="avatar mx-auto mb-2 h-10 w-10">
              {user.name?.charAt(0) ?? "?"}
            </span>
            <p className="font-bold">{user.name}</p>
            <p className="text-muted text-xs">{user.employeeId}</p>

            {qrCodes[user.id] && (
              <div className="mt-3 flex justify-center">
                <img
                  src={qrCodes[user.id]}
                  alt={t("users.qrCodeAlt", { name: user.name })}
                  className="h-36 w-36"
                />
              </div>
            )}
          </div>
        ))}

        {users.length === 0 && (
          <div className="card card-pad text-muted col-span-full flex items-center justify-center gap-2">
            {loaded ? (
              t("users.empty")
            ) : (
              <>
                <span className="spinner" />
                {t("common.loading")}
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
