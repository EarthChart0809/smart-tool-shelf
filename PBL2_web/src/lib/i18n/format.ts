import { APP_TIME_ZONE, LOCALE_DATE_TAGS, type Locale } from "./config";

export function formatDateTime(
  value: string | Date | null | undefined,
  locale: Locale,
): string {
  if (!value) return "-";

  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat(LOCALE_DATE_TAGS[locale], {
    timeZone: APP_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}