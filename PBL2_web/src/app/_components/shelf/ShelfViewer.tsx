"use client";

import dynamic from "next/dynamic";
import { useI18n, useT } from "@/lib/i18n/client";

function ShelfCanvasLoading() {
  const { messages } = useI18n();
  const t = useT();
  const label = messages["shelf.loadingModel"]
    ? t("shelf.loadingModel")
    : "3Dモデルを読み込み中...";

  return (
    <div className="text-muted flex h-full items-center justify-center gap-2 text-sm">
      <span className="spinner" />
      {label}
    </div>
  );
}

const ShelfCanvas = dynamic(() => import("./ShelfCanvas"), {
  ssr: false,
  loading: () => <ShelfCanvasLoading />,
});

interface Props {
  className?: string;
  drawerStates?: Record<number, boolean>;
  highlightIds?: number[];
}

export default function ShelfViewer({
  className,
  drawerStates,
  highlightIds,
}: Props) {
  return (
    <div
      className={
        className ??
        "h-[420px] w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--surface-2)]"
      }
    >
      <ShelfCanvas drawerStates={drawerStates} highlightIds={highlightIds} />
    </div>
  );
}
