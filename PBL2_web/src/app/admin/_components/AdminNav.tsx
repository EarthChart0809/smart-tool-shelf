"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faClipboardList,
  faBars,
  faBell,
  faClockRotateLeft,
  faCube,
  faGear,
  faHouse,
  faQrcode,
  faToolbox,
  faUsers,
  faUserShield,
} from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/lib/i18n/client";

/**
 * 管理画面のサイドバーメニュー（見た目専用のコンポーネント）
 * 今開いているページの項目を強調する。
 */
const NAV_ITEMS = [
  { href: "/admin/dashboard", labelKey: "nav.dashboard", icon: faHouse },
  { href: "/admin/alerts", labelKey: "nav.alerts", icon: faBell },
  { href: "/admin/shelf", labelKey: "nav.shelf", icon: faCube },
  { href: "/admin/tools", labelKey: "nav.tools", icon: faToolbox },
  { href: "/admin/users", labelKey: "nav.users", icon: faUsers },
  { href: "/admin/history", labelKey: "nav.history", icon: faClockRotateLeft },
  { href: "/admin/users/print", labelKey: "nav.qr", icon: faQrcode },
  { href: "/admin/audit-log", labelKey: "nav.auditLog", icon: faClipboardList },
  { href: "/admin/admins", labelKey: "nav.admins", icon: faUserShield },
  { href: "/admin/profile", labelKey: "nav.settings", icon: faGear },
] as const;

export default function AdminNav() {
  const pathname = usePathname();
  const t = useT();

  // 「/admin/users」と「/admin/users/print」のように前方一致が重なるので、
  // いちばん長く一致した項目だけを選択中にする
  const activeHref = NAV_ITEMS.map((item) => item.href)
    .filter((href) => pathname.startsWith(href))
    .sort((a, b) => b.length - a.length)[0];

  const active = NAV_ITEMS.find((item) => item.href === activeHref);

  return (
    <>
      {/* PC: 縦に並べたメニュー */}
      <div className="admin-nav-desktop">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`admin-nav-link ${item.href === activeHref ? "admin-nav-link-active" : ""}`}
          >
            <FontAwesomeIcon icon={item.icon} className="w-4" />
            {t(item.labelKey)}
          </Link>
        ))}
      </div>

      {/* スマホ: 「メニュー」を押すと全項目をタイルで表示。
          key に今のページを入れているので、ページを移ると自動で閉じる */}
      <details key={pathname} className="admin-nav-mobile">
        <summary>
          <span className="flex min-w-0 items-center gap-2.5">
            {active && <FontAwesomeIcon icon={active.icon} className="w-4" />}
            <span className="truncate font-bold">
              {active ? t(active.labelKey) : t("nav.menu")}
            </span>
          </span>
          <span className="flex flex-none items-center gap-1.5 text-xs text-white/70">
            <FontAwesomeIcon icon={faBars} />
            {t("nav.menu")}
          </span>
        </summary>

        <div className="admin-nav-grid">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`admin-nav-tile ${item.href === activeHref ? "admin-nav-tile-active" : ""}`}
            >
              <FontAwesomeIcon icon={item.icon} className="text-lg" />
              {t(item.labelKey)}
            </Link>
          ))}
        </div>
      </details>
    </>
  );
}
