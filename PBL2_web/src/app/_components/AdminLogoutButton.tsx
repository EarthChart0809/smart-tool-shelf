"use client";

import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/client";

export default function AdminLogoutButton() {
  const router = useRouter();
  const supabase = createClient();
  const t = useT();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <button onClick={handleLogout} className="btn btn-on-dark btn-sm">
      <FontAwesomeIcon icon={faArrowRightFromBracket} />
      {t("header.logout")}
    </button>
  );
}
