"use client";

import { useEffect, useState } from "react";

type RegistrationRequest = {
  id: string;
  login: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: "employee" | "director";
  positionId: string | null;
  positionName: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  fullName: string;
};

export default function RegistrationRequestsClient() {
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/registration-requests", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRequests(json?.requests ?? []);
    } catch (e: any) {
      setError(e.message || "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  async function approveRequest(id: string) {
    setActionLoading(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/registration-requests/${encodeURIComponent(id)}/approve`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "approve_failed");
      setSuccess("Заявка одобрена");
      await load();
    } catch (e: any) {
      setError(e.message || "Ошибка при одобрении");
    } finally {
      setActionLoading(null);
    }
  }

  async function rejectRequest(id: string) {
    setActionLoading(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/admin/registration-requests/${encodeURIComponent(id)}/reject`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "reject_failed");
      setSuccess("Заявка отклонена");
      await load();
    } catch (e: any) {
      setError(e.message || "Ошибка при отклонении");
    } finally {
      setActionLoading(null);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const pendingRequests = requests.filter((r) => r.status === "pending");
  const processedRequests = requests.filter((r) => r.status !== "pending");

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</div>
      )}
      {success && (
        <div className="rounded-xl bg-green-50 p-4 text-sm text-green-800">{success}</div>
      )}

      {loading ? (
        <div className="text-sm text-zinc-500">Загрузка...</div>
      ) : pendingRequests.length === 0 && processedRequests.length === 0 ? (
        <div className="text-sm text-zinc-500">Нет заявок на регистрацию</div>
      ) : (
        <>
          {pendingRequests.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 mb-4">Ожидающие ({pendingRequests.length})</h2>
              <div className="space-y-3">
                {pendingRequests.map((r) => (
                  <div key={r.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-zinc-900">{r.fullName}</div>
                        <div className="mt-1 text-xs text-zinc-500">
                          Логин: {r.login} | Роль: {r.role === "employee" ? "Сотрудник" : "Директор"}
                        </div>
                        {r.positionName && (
                          <div className="mt-1 text-xs text-zinc-500">Должность: {r.positionName}</div>
                        )}
                        <div className="mt-1 text-xs text-zinc-500">
                          Дата заявки: {new Date(r.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => approveRequest(r.id)}
                          disabled={actionLoading === r.id}
                          className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60 hover:bg-emerald-700"
                        >
                          {actionLoading === r.id ? "Одобряем..." : "Одобрить"}
                        </button>
                        <button
                          onClick={() => rejectRequest(r.id)}
                          disabled={actionLoading === r.id}
                          className="rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-800 disabled:opacity-60 hover:bg-red-50"
                        >
                          {actionLoading === r.id ? "Отклоняем..." : "Отклонить"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {processedRequests.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 mb-4">Обработанные ({processedRequests.length})</h2>
              <div className="space-y-3">
                {processedRequests.map((r) => (
                  <div key={r.id} className="rounded-xl border border-zinc-200 bg-white p-4 opacity-60">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-zinc-900">{r.fullName}</div>
                        <div className="mt-1 text-xs text-zinc-500">
                          Логин: {r.login} | Роль: {r.role === "employee" ? "Сотрудник" : "Директор"}
                        </div>
                        {r.positionName && (
                          <div className="mt-1 text-xs text-zinc-500">Должность: {r.positionName}</div>
                        )}
                        <div className="mt-1 text-xs text-zinc-500">
                          Дата заявки: {new Date(r.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="text-sm font-medium">
                        {r.status === "approved" ? (
                          <span className="text-emerald-600">Одобрено</span>
                        ) : (
                          <span className="text-red-600">Отклонено</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
