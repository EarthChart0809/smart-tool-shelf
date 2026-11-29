import AdminHeader from "@/app/admin/_components/AdminHeader";
import { I18nProvider } from "@/lib/i18n/client";
import { getAdminLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n/messages";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getAdminLocale();
  const messages = getMessages(locale);

  return (
    // lang を付けると、タイ語のフォント選択や改行位置が適切になる
    <div lang={locale}>
      <I18nProvider locale={locale} messages={messages}>
        <AdminHeader locale={locale} />
        <div>{children}</div>
      </I18nProvider>
    </div>
  );
}