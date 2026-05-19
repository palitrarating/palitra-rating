"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type UserRow = {
  id: string;
  login: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: "employee" | "director" | "admin";
  positionId: string | null;
  positionName: string | null;
  fullName: string;
};

type CurrentProfileResp = {
  user: UserRow;
};

type UserStatsResp = {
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

type UserFeedbackResp = {
  period: { days: number; fromMs: number };
  feedback: FeedbackRow[];
};

function badgeStyleByScore(score: number) {
  if (score >= 4) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (score >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

export default function ProfileClient({ initialName }: { initialName: string }) {
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserRow | null>(null);
  const [stats, setStats] = useState<UserStatsResp | null>(null);
  const [receivedFeedback, setReceivedFeedback] = useState<FeedbackRow[]>([]);
  const [authoredFeedback, setAuthoredFeedback] = useState<FeedbackRow[]>([]);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const daysFromQuery = useMemo(() => {
    if (typeof window === "undefined") return null;
    const sp = new URLSearchParams(window.location.search);
    const v = Number(sp.get("days") ?? "");
    return Number.isFinite(v) && v >= 0 ? v : null;
  }, []);

  async function load(nextDays: number) {
    setLoading(true);
    try {
      const meRes = await fetch("/api/users/profile/current", { cache: "no-store" });
      const meJson = (await meRes.json().catch(() => null)) as CurrentProfileResp | null;
      if (!meRes.ok || !meJson?.user?.id) throw new Error("me_load_failed");
      setProfile(meJson.user);

      const stUrl = new URL(`/api/users/${encodeURIComponent(meJson.user.id)}/stats`, window.location.origin);
      stUrl.searchParams.set("days", String(nextDays));
      const stRes = await fetch(stUrl.toString(), { cache: "no-store" });
      const stJson = (await stRes.json().catch(() => null)) as UserStatsResp | null;
      if (!stRes.ok) throw new Error(((stJson as any)?.error as string | undefined) || "stats_load_failed");
      setStats(stJson);

      const fbUrl = new URL(`/api/users/${encodeURIComponent(meJson.user.id)}/feedback`, window.location.origin);
      fbUrl.searchParams.set("days", String(nextDays));
      const fbAuthoredUrl = new URL(
        `/api/users/${encodeURIComponent(meJson.user.id)}/feedback-authored`,
        window.location.origin
      );
      fbAuthoredUrl.searchParams.set("days", String(nextDays));

      const [fbRes, fbAuthoredRes] = await Promise.all([
        fetch(fbUrl.toString(), { cache: "no-store" }),
        fetch(fbAuthoredUrl.toString(), { cache: "no-store" }),
      ]);
      const fbJson = (await fbRes.json().catch(() => null)) as UserFeedbackResp | null;
      const fbAuthoredJson = (await fbAuthoredRes.json().catch(() => null)) as UserFeedbackResp | null;
      if (!fbRes.ok) throw new Error(((fbJson as any)?.error as string | undefined) || "feedback_load_failed");
      if (!fbAuthoredRes.ok) throw new Error(((fbAuthoredJson as any)?.error as string | undefined) || "feedback_load_failed");
      setReceivedFeedback(fbJson?.feedback ?? []);
      setAuthoredFeedback(fbAuthoredJson?.feedback ?? []);
    } catch {
      setProfile(null);
      setStats(null);
      setReceivedFeedback([]);
      setAuthoredFeedback([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initDays = daysFromQuery ?? 30;
    setDays(initDays);
    load(initDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(days), 150);
    return () => clearTimeout(t);
  }, [days]);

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
      setPasswordModalOpen(false);
    } catch {
      setPasswordError("Ошибка сети");
    } finally {
      setPasswordLoading(false);
    }
  }

  const avg = stats?.stats.avgScore;
  const s = avg != null ? badgeStyleByScore(avg) : null;

  return (
    <div className="min-h-screen bg-zinc-50 px-3 py-4 sm:px-4 sm:py-6 md:p-8">
      <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-6">
        <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Профиль</h1>
              <p className="mt-1 text-sm text-zinc-500">Сводная статистика и данные</p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Link
                href="/app"
                className="inline-flex justify-center rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                На главную
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCurrentPassword("");
                  setNewPassword("");
                  setPasswordError(null);
                  setPasswordSuccess(null);
                  setPasswordModalOpen(true);
                }}
                className="inline-flex justify-center rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Сменить пароль
              </button>
              <form action="/api/auth/logout" method="post" className="contents sm:block">
                <button
                  type="submit"
                  className="inline-flex justify-center rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Выход
                </button>
              </form>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 sm:w-auto"
            >
              <option value={0}>Все время</option>
              <option value={7}>Неделя</option>
              <option value={30}>Месяц</option>
              <option value={365}>Год</option>
            </select>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : !stats ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs text-zinc-500">Всего отзывов</div>
                <div className="mt-1 text-lg font-semibold text-zinc-900">{stats.stats.totalFeedbackCount}</div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs text-zinc-500">Положительных</div>
                <div className="mt-1 text-lg font-semibold text-zinc-900">{stats.stats.positiveFeedbackCount}</div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs text-zinc-500">Отрицательных</div>
                <div className="mt-1 text-lg font-semibold text-zinc-900">{stats.stats.negativeFeedbackCount}</div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs text-zinc-500">Средняя (за период)</div>
                <div className="mt-2">
                  {avg != null && s ? (
                    <div className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                      {avg.toFixed(2)}
                    </div>
                  ) : (
                    <div className="text-sm font-semibold text-zinc-500">—</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {passwordModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4">
            <div className="max-h-[calc(100vh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-[0_20px_60px_rgba(0,0,0,0.25)] sm:max-h-[calc(100vh-2rem)] sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Сменить пароль</div>
                  <div className="mt-1 text-sm text-zinc-500">Если вы забыли пароль, обратитесь к администратору.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordModalOpen(false);
                    setCurrentPassword("");
                    setNewPassword("");
                    setPasswordError(null);
                    setPasswordSuccess(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 sm:shrink-0"
                >
                  Закрыть
                </button>
              </div>

              <form onSubmit={onChangePassword} className="mt-4 space-y-4">
                <label className="block text-sm font-medium text-zinc-700">
                  Текущий пароль
                  <input
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    required
                  />
                </label>

                <label className="block text-sm font-medium text-zinc-700">
                  Новый пароль
                  <input
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    required
                    minLength={6}
                  />
                </label>

                {passwordError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {passwordError}
                  </div>
                ) : null}

                {passwordSuccess ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                    {passwordSuccess}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordModalOpen(false);
                      setCurrentPassword("");
                      setNewPassword("");
                      setPasswordError(null);
                      setPasswordSuccess(null);
                    }}
                    className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {passwordLoading ? "Сохраняем..." : "Сохранить"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
            <h2 className="text-lg font-semibold text-zinc-900">Отзывы на меня</h2>

            {loading ? (
              <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
            ) : receivedFeedback.length === 0 ? (
              <div className="mt-4 text-sm text-zinc-500">Нет отзывов за период</div>
            ) : (
              <div className="mt-4 space-y-3">
                {receivedFeedback.slice(0, 8).map((f) => {
                  const bs = badgeStyleByScore(f.score);
                  return (
                    <div key={f.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/app/users/${encodeURIComponent(f.authorUserId)}`}
                            className="text-sm font-semibold text-zinc-900 hover:underline"
                          >
                            {f.authorFullName}
                          </Link>
                          <div className="mt-1 text-xs text-zinc-500">
                            Номер заявки: {f.requestNumber} | {new Date(f.createdAt).toLocaleDateString()}
                          </div>
                          {f.comment ? <div className="mt-2 text-sm text-zinc-700">{f.comment}</div> : null}
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${bs.bg} ${bs.text}`}>
                          {f.score}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
            <h2 className="text-lg font-semibold text-zinc-900">Отзывы от меня</h2>

            {loading ? (
              <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
            ) : authoredFeedback.length === 0 ? (
              <div className="mt-4 text-sm text-zinc-500">Нет отзывов за период</div>
            ) : (
              <div className="mt-4 space-y-3">
                {authoredFeedback.slice(0, 8).map((f) => {
                  const bs = badgeStyleByScore(f.score);
                  return (
                    <div key={f.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/app/users/${encodeURIComponent(f.targetUserId)}`}
                            className="text-sm font-semibold text-zinc-900 hover:underline"
                          >
                            {f.targetFullName}
                          </Link>
                          <div className="mt-1 text-xs text-zinc-500">
                            Номер заявки: {f.requestNumber} | {new Date(f.createdAt).toLocaleDateString()}
                          </div>
                          {f.comment ? <div className="mt-2 text-sm text-zinc-700">{f.comment}</div> : null}
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${bs.bg} ${bs.text}`}>
                          {f.score}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
