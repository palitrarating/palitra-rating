"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type QuickReply = { id: string; text: string; createdAt: number; updatedAt: number };

type UserRow = {
  id: string;
  login: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: "employee" | "director" | "admin";
  positionId: string | null;
  positionName: string | null;
  createdAt: number;
  updatedAt: number;
  fullName: string;
};

type UserStats = {
  period: { days: number; fromMs: number };
  user: UserRow;
  stats: {
    totalFeedbackCount: number;
    positiveFeedbackCount: number;
    negativeFeedbackCount: number;
    avgScore: number | null;
  };
};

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
  quickReplies: Array<{ id: string; text: string }>;
  canCurrentUserEdit: boolean;
  isOwnFeedback: boolean;
};

function badgeStyleByScore(score: number) {
  if (score >= 4) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (score >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, i) => {
        const n = i + 1;
        const active = n <= value;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={
              active
                ? "h-10 w-10 rounded-xl bg-amber-100 text-lg text-amber-700"
                : "h-10 w-10 rounded-xl bg-zinc-100 text-lg text-zinc-500 hover:bg-zinc-200"
            }
            aria-label={`${n} stars`}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

export default function UserClient({ userId }: { userId: string }) {
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);

  const [allUsers, setAllUsers] = useState<UserRow[]>([]);
  const [targetUserId, setTargetUserId] = useState<string>(userId);
  const [targetUserQuery, setTargetUserQuery] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFeedback, setEditingFeedback] = useState<FeedbackRow | null>(null);
  const [requestNumber, setRequestNumber] = useState("");
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedQuickReplyIds, setSelectedQuickReplyIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sentiment = score >= 4 ? "positive" : "negative";

  async function loadQuickReplies() {
    try {
      const qrUrl = new URL("/api/quick-replies", window.location.origin);
      qrUrl.searchParams.set("sentiment", sentiment);
      const qrRes = await fetch(qrUrl.toString(), { cache: "no-store" });
      const qrJson = await qrRes.json().catch(() => null);
      if (qrRes.ok) setQuickReplies((qrJson?.quickReplies ?? []) as QuickReply[]);
      else setQuickReplies([]);
    } catch {
      setQuickReplies([]);
    }
  }

  const [deleteTarget, setDeleteTarget] = useState<FeedbackRow | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const periodLabel = useMemo(() => {
    if (days === 0) return "Все время";
    if (days === 7) return "Неделя";
    if (days === 30) return "Месяц";
    if (days === 365) return "Год";
    return "Месяц";
  }, [days]);

  useEffect(() => {
    if (!modalOpen) return;
    loadQuickReplies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentiment, modalOpen]);

  async function load(nextDays: number) {
    setLoading(true);
    try {
      const usersRes = await fetch("/api/users/list", { cache: "no-store" });
      const usersJson = await usersRes.json().catch(() => null);
      if (usersRes.ok) setAllUsers((usersJson?.users ?? []) as UserRow[]);
      else setAllUsers([]);

      const urlStats = new URL(`/api/users/${encodeURIComponent(userId)}/stats`, window.location.origin);
      urlStats.searchParams.set("days", String(nextDays));
      const sRes = await fetch(urlStats.toString(), { cache: "no-store" });
      const sJson = await sRes.json().catch(() => null);
      if (!sRes.ok) throw new Error(sJson?.error || "stats_load_failed");

      const urlFeedback = new URL(`/api/users/${encodeURIComponent(userId)}/feedback`, window.location.origin);
      urlFeedback.searchParams.set("days", String(nextDays));
      const fRes = await fetch(urlFeedback.toString(), { cache: "no-store" });
      const fJson = await fRes.json().catch(() => null);
      if (!fRes.ok) throw new Error(fJson?.error || "feedback_load_failed");

      await loadQuickReplies();

      setStats(sJson as UserStats);
      setFeedback((fJson?.feedback ?? []) as FeedbackRow[]);

      const fetchedId = (sJson as UserStats | null)?.user?.id;
      if (fetchedId) setTargetUserId(fetchedId);
    } catch {
      setStats(null);
      setFeedback([]);
      setQuickReplies([]);
      setAllUsers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => load(days), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  useEffect(() => {
    setSelectedQuickReplyIds((prev) => {
      if (!quickReplies.length) return new Set();
      const allowed = new Set(quickReplies.map((q) => q.id));
      const next = new Set<string>();
      for (const id of prev) if (allowed.has(id)) next.add(id);
      return next;
    });
  }, [sentiment, quickReplies]);

  function openCreate() {
    setEditingFeedback(null);
    setRequestNumber("");
    setScore(5);
    setComment("");
    setSelectedQuickReplyIds(new Set());
    setTargetUserId(stats?.user?.id ?? userId);
    setTargetUserQuery("");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: FeedbackRow) {
    setEditingFeedback(row);
    setRequestNumber(row.requestNumber);
    setScore(row.score);
    setComment(row.comment ?? "");
    setSelectedQuickReplyIds(new Set((row.quickReplies ?? []).map((x) => x.id)));
    setError(null);
    setModalOpen(true);
  }

  async function submit() {
    if (!stats?.user) return;

    setError(null);
    const rn = requestNumber.trim();
    if (!rn) {
      setError("Номер заявки обязателен");
      return;
    }

    setSaving(true);
    try {
      if (editingFeedback) {
        const res = await fetch("/api/feedback/update", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            feedbackId: editingFeedback.id,
            score,
            comment: comment.trim() || undefined,
            quickReplyIds: Array.from(selectedQuickReplyIds),
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setError(json?.error ? String(json.error) : `http_${res.status}`);
          return;
        }
      } else {
        const res = await fetch("/api/feedback/create", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            targetUserId,
            requestNumber: rn,
            score,
            comment: comment.trim() || undefined,
            quickReplyIds: Array.from(selectedQuickReplyIds),
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setError(json?.error ? String(json.error) : `http_${res.status}`);
          return;
        }
      }

      setModalOpen(false);
      await load(days);
    } catch {
      setError("network_error");
    } finally {
      setSaving(false);
    }
  }

  async function submitDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);

    const r = deleteReason.trim();
    if (r.length < 3) {
      setDeleteError("Причина должна быть минимум 3 символа");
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
        setDeleteError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }

      setDeleteTarget(null);
      setDeleteReason("");
      await load(days);
    } catch {
      setDeleteError("network_error");
    } finally {
      setDeleting(false);
    }
  }

  const user = stats?.user;
  const avg = stats?.stats.avgScore;

  const trimmedTargetQ = targetUserQuery.trim().toLowerCase();
  const targetResults = trimmedTargetQ
    ? allUsers
        .filter((u) => u.role === "employee" || u.role === "director")
        .filter((u) => {
          const hay = `${u.fullName} ${u.login} ${u.positionName ?? ""}`.toLowerCase();
          return hay.includes(trimmedTargetQ);
        })
        .slice(0, 12)
    : [];

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">{user?.fullName ?? "Пользователь"}</h1>
              <p className="mt-1 text-sm text-zinc-500">
                {user?.positionName ?? "Без должности"} | период: {periodLabel}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/director"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Оставить отзыв
              </button>
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value={0}>Все время</option>
                <option value={7}>Неделя</option>
                <option value={30}>Месяц</option>
                <option value={365}>Год</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="text-xs text-zinc-500">Всего отзывов</div>
              <div className="mt-1 text-lg font-semibold text-zinc-900">{stats?.stats.totalFeedbackCount ?? 0}</div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="text-xs text-zinc-500">Положительных</div>
              <div className="mt-1 text-lg font-semibold text-zinc-900">{stats?.stats.positiveFeedbackCount ?? 0}</div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="text-xs text-zinc-500">Отрицательных</div>
              <div className="mt-1 text-lg font-semibold text-zinc-900">{stats?.stats.negativeFeedbackCount ?? 0}</div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="text-xs text-zinc-500">Средняя оценка</div>
              <div className="mt-2">
                {avg != null ? (
                  (() => {
                    const s = badgeStyleByScore(avg);
                    return (
                      <div className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                        {avg.toFixed(2)}
                      </div>
                    );
                  })()
                ) : (
                  <div className="text-sm font-semibold text-zinc-500">—</div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Отзывы</h2>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : feedback.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет отзывов за период</div>
          ) : (
            <div className="mt-4 space-y-3">
              {feedback.map((f) => {
                const s = badgeStyleByScore(f.score);
                return (
                  <div key={f.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/director/users/${encodeURIComponent(f.authorUserId)}`}
                          className="text-sm font-semibold text-zinc-900 hover:underline"
                        >
                          {f.authorFullName}
                        </Link>
                        <div className="mt-1 text-xs text-zinc-500">
                          Номер заявки: {f.requestNumber} | {new Date(f.createdAt).toLocaleDateString()}
                        </div>
                        {f.comment ? <div className="mt-2 text-sm text-zinc-700">{f.comment}</div> : null}
                        {f.quickReplies?.length ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {f.quickReplies.map((qr) => (
                              <span
                                key={qr.id}
                                className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700"
                              >
                                {qr.text}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {f.canCurrentUserEdit ? (
                            <button
                              type="button"
                              onClick={() => openEdit(f)}
                              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                            >
                              Редактировать
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(f);
                              setDeleteReason("");
                              setDeleteError(null);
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

        {modalOpen ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">
                    {editingFeedback ? "Редактировать отзыв" : "Оставить отзыв"}
                  </div>
                  <div className="mt-1 text-sm text-zinc-500">
                    {editingFeedback ? (user?.fullName ?? "") : "Выбери получателя"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                {!editingFeedback ? (
                  <>
                    <label className="text-sm font-medium text-zinc-700">На кого</label>
                    <input
                      value={targetUserQuery}
                      onChange={(e) => setTargetUserQuery(e.target.value)}
                      placeholder="Введи фамилию для поиска"
                      className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    />
                    {trimmedTargetQ ? (
                      <div className="mt-2 max-h-[260px] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-2">
                        <div className="space-y-2">
                          {targetResults.length === 0 ? (
                            <div className="px-3 py-2 text-sm text-zinc-500">Ничего не найдено</div>
                          ) : (
                            targetResults.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => {
                                  setTargetUserId(u.id);
                                  setTargetUserQuery(u.fullName);
                                }}
                                className={
                                  u.id === targetUserId
                                    ? "block w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-left hover:bg-emerald-100"
                                    : "block w-full rounded-xl px-3 py-2 text-left hover:bg-zinc-50"
                                }
                              >
                                <div className="text-sm font-semibold text-zinc-900">{u.fullName}</div>
                                <div className="mt-0.5 text-xs text-zinc-500">{u.positionName ?? "Без должности"}</div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Номер заявки</label>
                <input
                  value={requestNumber}
                  onChange={(e) => setRequestNumber(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  placeholder="Например: 25-001"
                />
              </div>

              <div className="mt-4">
                <div className="text-sm font-medium text-zinc-700">Оценка</div>
                <div className="mt-2">
                  <Stars value={score} onChange={setScore} />
                </div>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Комментарий</label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="mt-2 h-24 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  placeholder="Можно оставить пару слов"
                />
              </div>

              <div className="mt-4">
                <div className="text-sm font-medium text-zinc-700">Быстрые ответы</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {quickReplies.map((qr) => {
                    const active = selectedQuickReplyIds.has(qr.id);
                    return (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => {
                          setSelectedQuickReplyIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(qr.id)) next.delete(qr.id);
                            else next.add(qr.id);
                            return next;
                          });
                        }}
                        className={
                          active
                            ? "rounded-full bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white"
                            : "rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-800 hover:bg-zinc-50"
                        }
                      >
                        {qr.text}
                      </button>
                    );
                  })}
                  {quickReplies.length === 0 ? <div className="text-sm text-zinc-500">Нет быстрых ответов</div> : null}
                </div>
              </div>

              {error ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={submit}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? "Сохраняю..." : "Сохранить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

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
                    setDeleteReason("");
                    setDeleteError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Причина</label>
                <textarea
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  className="mt-2 h-24 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  placeholder="Например: нарушение правил/ошибка"
                />
              </div>

              {deleteError ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {deleteError}
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteReason("");
                    setDeleteError(null);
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
      </div>
    </div>
  );
}
