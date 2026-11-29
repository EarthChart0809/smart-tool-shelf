"use client";

import { useState } from "react";
import QRCode from "qrcode";
import JSZip from "jszip";
import { useT } from "@/lib/i18n/client";

interface User {
  id: number;
  employeeId: string;
  name: string;
}

export default function QrBulkDownload({ users }: { users: User[] }) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDownload = async () => {
    if (users.length === 0) {
      setError(t("users.noRegisteredQr"));
      return;
    }

    setLoading(true);
    setError("");

    try {
      const zip = new JSZip();

      for (const user of users) {
        const dataUrl = await QRCode.toDataURL(user.employeeId, {
          width: 400,
          margin: 2,
        });

        // data:image/png;base64,xxxx の base64 部分だけを取り出して ZIP に入れる
        const base64 = dataUrl.split(",")[1];

        // ファイル名に使えない文字が混ざっても壊れないよう置換しておく
        const safeName = user.name.replace(/[\\/:*?"<>|]/g, "_");

        zip.file(`${user.employeeId}_${safeName}.png`, base64, {
          base64: true,
        });
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = t("users.qrZipFileName");
      link.click();

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setError(t("users.qrGenerationFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleDownload}
        disabled={loading}
        className="rounded bg-green-700 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {loading
          ? t("users.qrGenerating")
          : t("users.qrBulkDownload", { count: users.length })}
      </button>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
