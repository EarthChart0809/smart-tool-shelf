"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelope, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { useApiError, useT } from "@/lib/i18n/client";

interface Admin {
  id: string;
  name: string;
  email: string;
  passwordSet: boolean;
  createdAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAdmin(value: unknown): value is Admin {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    typeof value.passwordSet === "boolean" &&
    typeof value.createdAt === "string"
  );
}

function isAdminList(value: unknown): value is Admin[] {
  return Array.isArray(value) && value.every(isAdmin);
}

function isApiErrorPayload(
  value: unknown,
): value is { code?: string; message?: string } {
  return (
    isRecord(value) &&
    (!("code" in value) || typeof value.code === "string") &&
    (!("message" in value) || typeof value.message === "string")
  );
}

export default function AdminAdminsPage() {
  const t = useT();
  const apiError = useApiError();

  const [admins, setAdmins] = useState<Admin[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const response = await fetch("/api/admin/admins");
    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      alert(
        apiError(
          response.status,
          isApiErrorPayload(data) ? data : null,
        ),
      );
      return;
    }

    if (!isAdminList(data)) {
      alert(t("errors.generic"));
      return;
    }

    setAdmins(data);
  };

  const handleInvite = async () => {
    setError("");
    setMessage("");

    const response = await fetch("/api/admin/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email }),
    });

    const data = await response.json().catch(() => ({
      success: false,
      message: t("errors.generic"),
    }));

    if (!response.ok || !data.success) {
      setError(apiError(response.status, data));
      return;
    }

    setMessage(t("admins.inviteSent", { email }));
    setName("");
    setEmail("");
    await load();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(t("admins.confirmDelete", { name }))) return;

    const response = await fetch(`/api/admin/admins/${id}`, {
      method: "DELETE",
    });

    const data = await response.json().catch(() => ({
      success: false,
      message: t("errors.generic"),
    }));

    if (!response.ok || !data.success) {
      alert(apiError(response.status, data));
      return;
    }

    await load();
  };

  return (
    <main className="container-app max-w-3xl py-8">
      <h1 className="page-title">{t("admins.title")}</h1>
      <p className="page-desc">{t("admins.description")}</p>

      <section className="panel mt-6">
        <div className="panel-head">
          <h2 className="section-title">{t("admins.inviteTitle")}</h2>
        </div>
        <div className="panel-body space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t("admins.name")}</label>
              <input
                className="input"
                placeholder={t("admins.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">{t("admins.email")}</label>
              <input
                className="input"
                placeholder="admin@example.com"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="banner banner-error">{error}</p>}
          {message && <p className="banner banner-ok">{message}</p>}

          <button onClick={handleInvite} className="btn btn-primary">
            <FontAwesomeIcon icon={faEnvelope} />
            {t("admins.inviteSubmit")}
          </button>
        </div>
      </section>

      <section className="panel mt-5">
        <div className="panel-head">
          <h2 className="section-title">
            {t("admins.listTitle")}
            <span className="count">{admins.length}</span>
          </h2>
        </div>

        {admins.map((admin) => (
          <div
            key={admin.id}
            className="panel-row flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-bold">
                {admin.name}
                {!admin.passwordSet && (
                  <span className="badge badge-warn">
                    {t("admins.pendingInvite")}
                  </span>
                )}
              </p>
              <p className="text-muted truncate text-xs">{admin.email}</p>
            </div>

            <button
              onClick={() => handleDelete(admin.id, admin.name)}
              className="btn btn-danger btn-sm flex-none"
            >
              <FontAwesomeIcon icon={faTrashCan} />
              {t("admins.delete")}
            </button>
          </div>
        ))}
      </section>
    </main>
  );
}
