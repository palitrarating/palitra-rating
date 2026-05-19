"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type FeedbackRow = {
  id: string;
  requestNumber: string;
  authorUserId: string;
  targetUserId: string;
  score: number;
  comment: string | null;
  createdAt: number;
  updatedAt: number;
  authorFullName: string;
  targetFullName: string;
};

type FeedbackDetails = {
  id: string;
  requestNumber: string;
  authorUserId: string;
  targetUserId: string;
  score: number;
  comment: string | null;
  createdAt: number;
  updatedAt: number;
  authorFullName: string;
  targetFullName: string;
  quickReplies: Array<{ id: string; text: string }>;
};

function badgeStyleByScore(score: number) {
  if (score >= 4) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (score >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

export default function FeedbackClient() {
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [score, setScore] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<FeedbackRow[]>([]);

  const [detailsTarget, setDetailsTarget] = useState<FeedbackRow | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [details, setDetails] = useState<FeedbackDetails | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<FeedbackRow | null>(null);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(next: { q: string; userId: string; score: string }) {
    setLoading(true);
    try {
      const url = new URL("/api/admin/feedback", window.location.origin);
      if (next.q.trim()) url.searchParams.set("q", next.q.trim());
      if (next.userId.trim()) url.searchParams.set("userId", next.userId.trim());
      if (next.score.trim()) url.searchParams.set("score", next.score.trim());

      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.feedback ?? []) as FeedbackRow[]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load({ q: "", userId: "", score: "" });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      load({ q, userId, score });
    }, 250);
    return () => clearTimeout(t);
  }, [q, userId, score]);

  async function submitDelete() {
    if (!deleteTarget) return;
    setError(null);
    const r = reason.trim();
    if (r.length < 3) {
      setError("Причина должна быть минимум 3 символа");
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch("/api/feedback/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ feedbackId: deleteTarget.id, reason: r }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setDeleteTarget(null);
      setReason("");
      await load({ q, userId, score });
    } catch {
      setError("network_error");
    } finally {
      setDeleting(false);
    }
  }

  async function openDetails(f: FeedbackRow) {
    setDetailsTarget(f);
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(true);
    try {
      const url = new URL(`/api/admin/feedback/${encodeURIComponent(f.id)}`, window.location.origin);
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setDetailsError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setDetails((json?.feedback ?? null) as FeedbackDetails | null);
    } catch {
      setDetailsError("network_error");
    } finally {
      setDetailsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Отзывы</h1>
              <p className="mt-1 text-sm text-zinc-500">Модерация, поиск, удаление</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Выход
                </button>
              </form>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск по номеру заявки или комментарию"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
            <input
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="userId (author/target)"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
            <select
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              <option value="">Любая оценка</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Список</h2>
            <button
              type="button"
              onClick={() => load({ q, userId, score })}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
            >
              Обновить
            </button>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : rows.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4 space-y-3">
              {rows.map((f) => {
                const s = badgeStyleByScore(f.score);
                return (
                  <div key={f.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/users?q=${encodeURIComponent(f.targetFullName)}`}
                          className="text-sm font-semibold text-zinc-900 hover:underline"
                        >
                          {f.targetFullName}
                        </Link>
                        <div className="mt-1 text-xs text-zinc-500">
                          Автор:{" "}
                          <Link
                            href={`/admin/users?q=${encodeURIComponent(f.authorFullName)}`}
                            className="text-zinc-700 hover:underline"
                          >
                            {f.authorFullName}
                          </Link>
                          {" "}| Номер заявки: {f.requestNumber} | {new Date(f.createdAt).toLocaleDateString()}
                        </div>
                        {f.comment ? <div className="mt-2 text-sm text-zinc-700">{f.comment}</div> : null}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openDetails(f)}
                            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                          >
                            Детали
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(f);
                              setReason("");
                              setError(null);
                            }}
                            className="rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>

                      <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                        {f.score}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {deleteTarget ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Удалить отзыв</div>
                  <div className="mt-1 text-sm text-zinc-500">
                    {deleteTarget.authorFullName} → {deleteTarget.targetFullName} | {deleteTarget.requestNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setReason("");
                    setError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Причина</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-2 h-24 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  placeholder="Например: нарушение правил/ошибка"
                />
              </div>

              {error ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setReason("");
                    setError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={submitDelete}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Удаляю..." : "Удалить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {detailsTarget ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Детали отзыва</div>
                  <div className="mt-1 text-sm text-zinc-500">
                    {detailsTarget.authorFullName} → {detailsTarget.targetFullName} | {detailsTarget.requestNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailsTarget(null);
                    setDetails(null);
                    setDetailsError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              {detailsLoading ? (
                <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
              ) : detailsError ? (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {detailsError}
                </div>
              ) : !details ? (
                <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <div className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="text-xs text-zinc-500">Оценка</div>
                      <div className="mt-1 text-lg font-semibold text-zinc-900">{details.score}</div>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="text-xs text-zinc-500">Даты</div>
                      <div className="mt-1 text-sm text-zinc-900">
                        {new Date(details.createdAt).toLocaleString()} → {new Date(details.updatedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {details.comment ? (
                    <div className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="text-xs text-zinc-500">Комментарий</div>
                      <div className="mt-2 whitespace-pre-wrap text-sm text-zinc-900">{details.comment}</div>
                    </div>
                  ) : null}

                  <div className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="text-xs text-zinc-500">Быстрые ответы</div>
                    {details.quickReplies.length === 0 ? (
                      <div className="mt-2 text-sm text-zinc-500">Нет</div>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {details.quickReplies.map((qr) => (
                          <span
                            key={qr.id}
                            className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-sm text-zinc-800"
                          >
                            {qr.text}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
