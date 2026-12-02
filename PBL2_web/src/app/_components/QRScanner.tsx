"use client";

import { Scanner } from "@yudiel/react-qr-scanner";
import { useRef } from "react";

interface QRScannerProps {
  onRead: (employeeId: string) => void;
}

export default function QRScanner({ onRead }: QRScannerProps) {
  const scanned = useRef(false);

  return (
    <div className="bg-black/5">
      <Scanner
        constraints={{
          facingMode: "environment",
        }}
        onScan={(result) => {
          if (scanned.current) return;

          if (result.length === 0) return;

          scanned.current = true;

          onRead(result[0].rawValue);

          // 2秒後にまた読めるようにする（登録されていないQRを読んだあとも、
          // 再読み込みせずに次のQRを読めるように）。同じQRの連続読み取りは
          // この2秒で防ぎ、ログイン中の二重処理は呼び出し側の loading で防ぐ
          setTimeout(() => {
            scanned.current = false;
          }, 2000);
        }}
        onError={(error) => {
          console.error(error);
        }}
      />
    </div>
  );
}
