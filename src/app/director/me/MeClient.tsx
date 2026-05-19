"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

function badgeStyleByValue(v: number) {
  if (v >= 4) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

function periodLabel(days: number) {
  if (days === 0) return "Все время";
  if (days === 7) return "Неделя";
  if (days === 30) return "Месяц";
  if (days === 365) return "Год";
  return "Месяц";
}

type Resp = {
  period: { days: number; fromMs: number };
  user: { id: string; role: string };
  overall: { avgScore: number | null; feedbackCount: number };
  feedback: Array<{
    id: string;
    requestNumber: string;
    score: number;
    comment: string | null;
    createdAt: number;
    updatedAt: number;
    authorUserId: string;
    targetUserId: string;
    targetFullName: string;
  }>;
};

export default function MeClient() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Resp | null>(null);
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [sortBy, setSortBy] = useState<"date" | "score">("date");

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const days = useMemo(() => {
    if (typeof window === "undefined") return 30;
    const sp = new URLSearchParams(window.location.search);
    const v = Number(sp.get("days") ?? "30");
    if (!Number.isFinite(v) || v < 0) return 30;
    if (v === 0 || v === 7 || v === 30 || v === 365) return v;
    return 30;
  }, []);

  async function load() {
    setLoading(true);
    try {
      const url = new URL("/api/director/me", window.location.origin);
      url.searchParams.set("days", String(days));
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setData(json as Resp);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    setPasswordLoading(true);
    try {
      const res = await fetch("/api/users/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        if (json?.error === "invalid_current_password") setPasswordError("Неверный текущий пароль");
        else setPasswordError("Ошибка при смене пароля");
        return;
      }

      setPasswordSuccess("Пароль успешно изменен");
      setCurrentPassword("");
      setNewPassword("");
      setShowPasswordForm(false);
    } catch {
      setPasswordError("Ошибка сети");
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Мои оценки</h1>
              <p className="mt-1 text-sm text-zinc-500">Период: {periodLabel(days)}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/director/statistics"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Статистика
              </Link>
              <Link
                href="/director/manage"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Доска
              </Link>
              <Link
                href="/director"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Главная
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

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50 px-4 py-3">
            <div className="text-sm text-zinc-700">Средняя:</div>
            {data?.overall.avgScore != null ? (
              (() => {
                const s = badgeStyleByValue(data.overall.avgScore);
                return (
                  <div className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                    {data.overall.avgScore.toFixed(2)}
                  </div>
                );
              })()
            ) : (
              <div className="text-sm font-semibold text-zinc-500">—</div>
            )}
            <div className="text-sm text-zinc-700">({data?.overall.feedbackCount ?? 0} отзывов)</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900">Смена пароля</h2>
              <p className="mt-1 text-sm text-zinc-500">
                Если вы забыли пароль, обратитесь к администратору.
              </p>
            </div>
            {!showPasswordForm && (
              <button
                onClick={() => setShowPasswordForm(true)}
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Сменить пароль
              </button>
            )}
          </div>

          {showPasswordForm && (
            <form onSubmit={onChangePassword} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">
                  Текущий пароль
                  <input
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
                    required
                  />
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">
                  Новый пароль
                  <input
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
                    required
                    minLength={6}
                  />
                </label>
              </div>
              {passwordError && (
                <p className="text-sm text-red-600">{passwordError}</p>
              )}
              {passwordSuccess && (
                <p className="text-sm text-green-600">{passwordSuccess}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="rounded-xl bg-[#ff4d4d] px-4 py-2 font-medium text-white disabled:opacity-60"
                >
                  {passwordLoading ? "Сохраняем..." : "Сохранить"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm(false);
                    setCurrentPassword("");
                    setNewPassword("");
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Оставленные мной отзывы</h2>
            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "date" | "score")}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value="date">По дате</option>
                <option value="score">По оценке</option>
              </select>
              <button
                type="button"
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
              >
                Сортировка: {sort === "asc" ? "↑" : "↓"}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : !data || data.feedback.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет оценок за период</div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.feedback
                .slice()
                .sort((a, b) => {
                  if (sortBy === "score") {
                    return sort === "asc" ? a.score - b.score : b.score - a.score;
                  }
                  return sort === "asc" ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
                })
                .map((r) => {
                  const s = badgeStyleByValue(r.score);
                  return (
                    <Link
                      key={r.id}
                      href={`/director/users/${encodeURIComponent(r.targetUserId)}`}
                      className="relative block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                    >
                      <div className="relative min-w-0">
                        <div className={`absolute right-0 top-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                          {r.score}
                        </div>
                        <div className="flex items-start justify-between gap-3 pr-28">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-zinc-900">{r.targetFullName}</div>
                            <div className="mt-1 text-xs text-zinc-500">
                              Номер заявки: {r.requestNumber} | {new Date(r.createdAt).toLocaleDateString()}
                            </div>
                            {r.comment ? (
                              <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-800">{r.comment}</div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
