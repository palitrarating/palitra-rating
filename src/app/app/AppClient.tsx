"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type CurrentUser = {
  id: string;
  role: "employee" | "director" | "admin";
  fullName: string;
  positionId: string | null;
};

type QuickReply = { id: string; text: string; createdAt: number; updatedAt: number };

type BoardPostRow = {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  categoryId: string;
  categoryName: string;
  authorUserId: string;
  authorFullName: string;
  isNew: boolean;
};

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

function badgeStyleByStars(stars: number) {
  if (stars >= 4) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (stars >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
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

export default function AppClient({ userName }: { userName: string }) {
  const [searchQ, setSearchQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [sortBy, setSortBy] = useState<"avg" | "positive">("avg");
  const [rankingDays, setRankingDays] = useState(30);
  const [statsByUserId, setStatsByUserId] = useState<Record<string, UserStats["stats"]>>({});
  const [latestFeedback, setLatestFeedback] = useState<FeedbackRow[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [boardPosts, setBoardPosts] = useState<BoardPostRow[]>([]);

  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackTargetUserId, setFeedbackTargetUserId] = useState<string>("");
  const [feedbackTargetQuery, setFeedbackTargetQuery] = useState("");
  const [feedbackRequestNumber, setFeedbackRequestNumber] = useState("");
  const [feedbackScore, setFeedbackScore] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [selectedQuickReplyIds, setSelectedQuickReplyIds] = useState<Set<string>>(new Set());

  const feedbackSentiment = feedbackScore >= 4 ? "positive" : "negative";

  async function markPostSeen(postId: string) {
    setBoardPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isNew: false } : p)));
    fetch("/api/app/board/posts/seen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ postIds: [postId] }),
    }).catch(() => null);
  }

  async function load(nextRankingDays: number) {
    setLoading(true);
    try {
      const userUrl = new URL("/api/users/list", window.location.origin);
      const usersRes = await fetch(userUrl.toString(), { cache: "no-store" });
      const usersJson = await usersRes.json().catch(() => null);
      if (!usersRes.ok) throw new Error(usersJson?.error || "users_load_failed");

      const [meRes, boardRes] = await Promise.all([
        fetch("/api/users/profile/current", { cache: "no-store" }),
        fetch("/api/app/board/posts", { cache: "no-store" }),
      ]);
      const meJson = await meRes.json().catch(() => null);
      if (!meRes.ok) throw new Error(meJson?.error || "me_load_failed");

      const boardJson = await boardRes.json().catch(() => null);
      const nextPosts = (boardRes.ok ? (boardJson?.posts ?? []) : []) as BoardPostRow[];
      setBoardPosts(nextPosts);

      const list = (usersJson?.users ?? []) as UserRow[];
      setUsers(list);
      setCurrentUser(meJson?.user ?? null);

      const feedbackRows: FeedbackRow[] = [];
      const statsMap: Record<string, UserStats["stats"]> = {};

      if (meJson?.user?.id) {
        const myFeedbackUrl = new URL(`/api/users/${encodeURIComponent(meJson.user.id)}/feedback`, window.location.origin);
        myFeedbackUrl.searchParams.set("days", String(nextRankingDays));
        const feedbackRes = await fetch(myFeedbackUrl.toString(), { cache: "no-store" });
        const feedbackJson = await feedbackRes.json().catch(() => null);
        if (feedbackRes.ok) {
          feedbackRows.push(...((feedbackJson?.feedback ?? []) as FeedbackRow[]));
        }
      }

      const statResults = await Promise.all(
        list.map(async (user) => {
          const url = new URL(`/api/users/${encodeURIComponent(user.id)}/stats`, window.location.origin);
          url.searchParams.set("days", String(nextRankingDays));
          const res = await fetch(url.toString(), { cache: "no-store" });
          const json = await res.json().catch(() => null);
          if (!res.ok) return null;
          return json as UserStats;
        })
      );

      for (const stat of statResults) {
        if (stat?.user?.id) {
          statsMap[stat.user.id] = stat.stats;
        }
      }

      setLatestFeedback(feedbackRows);
      setStatsByUserId(statsMap);
    } catch {
      setUsers([]);
      setStatsByUserId({});
      setLatestFeedback([]);
      setCurrentUser(null);
      setBoardPosts([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadQuickReplies() {
    try {
      const qrUrl = new URL("/api/quick-replies", window.location.origin);
      qrUrl.searchParams.set("sentiment", feedbackSentiment);
      const qrRes = await fetch(qrUrl.toString(), { cache: "no-store" });
      const qrJson = await qrRes.json().catch(() => null);
      if (qrRes.ok) setQuickReplies((qrJson?.quickReplies ?? []) as QuickReply[]);
      else setQuickReplies([]);
    } catch {
      setQuickReplies([]);
    }
  }

  useEffect(() => {
    if (!feedbackModalOpen) return;
    loadQuickReplies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbackSentiment, feedbackModalOpen]);

  useEffect(() => {
    setSelectedQuickReplyIds((prev) => {
      if (!quickReplies.length) return new Set();
      const allowed = new Set(quickReplies.map((q) => q.id));
      const next = new Set<string>();
      for (const id of prev) if (allowed.has(id)) next.add(id);
      return next;
    });
  }, [feedbackSentiment, quickReplies]);

  function openFeedbackModal() {
    const options = users.filter((u) => u.role === "employee" || u.role === "director");
    const first = options[0]?.id ?? "";
    setFeedbackTargetUserId(first);
    setFeedbackTargetQuery("");
    setFeedbackRequestNumber("");
    setFeedbackScore(5);
    setFeedbackComment("");
    setSelectedQuickReplyIds(new Set());
    setFeedbackError(null);
    setFeedbackModalOpen(true);
  }

  async function submitFeedback() {
    setFeedbackError(null);
    const rn = feedbackRequestNumber.trim();
    if (!feedbackTargetUserId) {
      setFeedbackError("Выбери получателя");
      return;
    }
    if (!rn) {
      setFeedbackError("Номер заявки обязателен");
      return;
    }

    setFeedbackSaving(true);
    try {
      const res = await fetch("/api/feedback/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetUserId: feedbackTargetUserId,
          requestNumber: rn,
          score: feedbackScore,
          comment: feedbackComment.trim() || undefined,
          quickReplyIds: Array.from(selectedQuickReplyIds),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedbackError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }

      setFeedbackModalOpen(false);
      await load(rankingDays);
    } catch {
      setFeedbackError("network_error");
    } finally {
      setFeedbackSaving(false);
    }
  }

  useEffect(() => {
    load(rankingDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      load(rankingDays);
    }, 250);
    return () => clearTimeout(t);
  }, [rankingDays]);

  const trimmedSearchQ = searchQ.trim().toLowerCase();
  const searchResults = trimmedSearchQ
    ? users
        .slice()
        .filter((u) => {
          const hay = `${u.fullName} ${u.login} ${u.positionName ?? ""}`.toLowerCase();
          return hay.includes(trimmedSearchQ);
        })
        .slice(0, 12)
    : [];

  const trimmedFeedbackTargetQ = feedbackTargetQuery.trim().toLowerCase();
  const feedbackTargetResults = trimmedFeedbackTargetQ
    ? users
        .filter((u) => u.role === "employee" || u.role === "director")
        .filter((u) => {
          const hay = `${u.fullName} ${u.login} ${u.positionName ?? ""}`.toLowerCase();
          return hay.includes(trimmedFeedbackTargetQ);
        })
        .slice(0, 12)
    : [];

  return (
    <div className="min-h-screen bg-zinc-50 px-3 py-4 sm:px-4 sm:py-6 md:p-8">
      <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-6">
        <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Привет, {userName}</h1>
              <p className="mt-1 text-sm text-zinc-500">Отзывы на тебя, рейтинг сотрудников и список пользователей</p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={openFeedbackModal}
                className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Оставить отзыв
              </button>
              <Link
                href="/app/profile"
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-center text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Личный кабинет
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Поиск по людям"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
          </div>

          {trimmedSearchQ ? (
            <div className="mt-3">
              {loading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : searchResults.length === 0 ? (
                <div className="text-sm text-zinc-500">Ничего не найдено</div>
              ) : (
                <div className="max-h-[260px] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-2">
                  <div className="space-y-2">
                    {searchResults.map((u) => (
                      <Link
                        key={u.id}
                        href={`/app/users/${encodeURIComponent(u.id)}`}
                        className="block rounded-xl px-3 py-2 hover:bg-zinc-50"
                      >
                        <div className="text-sm font-semibold text-zinc-900">{u.fullName}</div>
                        <div className="mt-0.5 text-xs text-zinc-500">{u.positionName ?? "Без должности"}</div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {feedbackModalOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4">
            <div className="max-h-[calc(100vh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-[0_20px_60px_rgba(0,0,0,0.25)] sm:max-h-[calc(100vh-2rem)] sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Оставить отзыв</div>
                  <div className="mt-1 text-sm text-zinc-500">Выбери получателя</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50 sm:shrink-0"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">На кого</label>
                <input
                  value={feedbackTargetQuery}
                  onChange={(e) => setFeedbackTargetQuery(e.target.value)}
                  placeholder="Введи фамилию для поиска"
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                />
                {trimmedFeedbackTargetQ ? (
                  <div className="mt-2 max-h-[260px] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-2">
                    <div className="space-y-2">
                      {feedbackTargetResults.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-zinc-500">Ничего не найдено</div>
                      ) : (
                        feedbackTargetResults.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setFeedbackTargetUserId(u.id);
                              setFeedbackTargetQuery(u.fullName);
                            }}
                            className={
                              u.id === feedbackTargetUserId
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
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Номер заявки</label>
                <input
                  value={feedbackRequestNumber}
                  onChange={(e) => setFeedbackRequestNumber(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  placeholder="Например: 25-001"
                />
              </div>

              <div className="mt-4">
                <div className="text-sm font-medium text-zinc-700">Оценка</div>
                <div className="mt-2">
                  <Stars value={feedbackScore} onChange={setFeedbackScore} />
                </div>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Комментарий</label>
                <textarea
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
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

              {feedbackError ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {feedbackError}
                </div>
              ) : null}

              <div className="mt-5 grid grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setFeedbackModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={feedbackSaving}
                  onClick={submitFeedback}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {feedbackSaving ? "Сохраняю..." : "Сохранить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <h2 className="text-lg font-semibold text-zinc-900">Рейтинг сотрудников</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:flex xl:items-center">
                <select
                  value={rankingDays}
                  onChange={(e) => setRankingDays(Number(e.target.value))}
                  className="min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value={0}>Все время</option>
                  <option value={7}>Неделя</option>
                  <option value={30}>Месяц</option>
                  <option value={365}>Год</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "avg" | "positive")}
                  className="min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value="avg">По средней оценке</option>
                  <option value="positive">По положительным</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
                  className="min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Сортировка: {sort === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>

            <div className="mt-4 max-h-[420px] space-y-3 overflow-auto pr-1">
              {loading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : (
                users
                  .filter((user) => user.role === "employee")
                  .slice()
                  .sort((a, b) => {
                    const sa = statsByUserId[a.id];
                    const sb = statsByUserId[b.id];
                    const aAvg = sa?.avgScore ?? -1;
                    const bAvg = sb?.avgScore ?? -1;
                    const aPos = sa?.positiveFeedbackCount ?? 0;
                    const bPos = sb?.positiveFeedbackCount ?? 0;
                    const aDiff = (sa?.positiveFeedbackCount ?? 0) - (sa?.negativeFeedbackCount ?? 0);
                    const bDiff = (sb?.positiveFeedbackCount ?? 0) - (sb?.negativeFeedbackCount ?? 0);

                    let result = 0;
                    if (sortBy === "avg") {
                      result = bAvg - aAvg || bPos - aPos || bDiff - aDiff;
                    } else {
                      result = bPos - aPos || bAvg - aAvg || bDiff - aDiff;
                    }

                    return sort === "asc" ? -result : result;
                  })
                  .map((user) => {
                    const stats = statsByUserId[user.id];
                    const avg = stats?.avgScore;
                    const badge = avg != null ? badgeStyleByStars(avg) : null;

                    return (
                      <Link
                        key={user.id}
                        href={`/app/users/${encodeURIComponent(user.id)}`}
                        className="block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-zinc-900">{user.fullName}</div>
                            <div className="mt-1 text-xs text-zinc-500">
                              {user.positionName ?? "Без должности"} |{" "}
                              <span className="text-emerald-700">+{stats?.positiveFeedbackCount ?? 0}</span> /{" "}
                              <span className="text-red-700">-{stats?.negativeFeedbackCount ?? 0}</span>
                            </div>
                          </div>
                          {avg != null && badge ? (
                            <div
                              className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${badge.bg} ${badge.text}`}
                            >
                              {avg.toFixed(2)}
                            </div>
                          ) : (
                            <div className="shrink-0 rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-500">—</div>
                          )}
                        </div>
                      </Link>
                    );
                  })
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">Доска</h2>
                <p className="mt-1 text-sm text-zinc-500">Объявления для твоего отдела</p>
              </div>
            </div>

            <div className="mt-4">
              {loading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : !currentUser?.positionId ? (
                <div className="text-sm text-zinc-500">У тебя не указан отдел</div>
              ) : boardPosts.length === 0 ? (
                <div className="text-sm text-zinc-500">Нет объявлений</div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto pr-1">
                  <div className="space-y-3">
                    {boardPosts.slice(0, 10).map((p) => (
                      <div
                        key={p.id}
                        className={
                          p.isNew
                            ? "rounded-xl border border-emerald-300 bg-white p-4"
                            : "rounded-xl border border-zinc-200 bg-white p-4"
                        }
                        onClick={() => {
                          if (!p.isNew) return;
                          markPostSeen(p.id);
                        }}
                      >
                        <div className="text-xs text-zinc-500">
                          {new Date(p.createdAt).toLocaleString()} · {p.categoryName}
                        </div>
                        <div className="mt-1 text-xs text-zinc-500">Автор: {p.authorFullName}</div>
                        <div className="mt-2 whitespace-pre-wrap text-sm text-zinc-800">{p.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)] sm:p-6">
          <h2 className="text-lg font-semibold text-zinc-900">Последние отзывы на тебя</h2>

          <div className="mt-4">
            {loading ? (
              <div className="text-sm text-zinc-500">Загрузка...</div>
            ) : latestFeedback.length === 0 ? (
              <div className="text-sm text-zinc-500">Пока нет отзывов</div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {latestFeedback.slice(0, 10).map((item) => {
                  const badge = badgeStyleByStars(item.score);
                  return (
                    <div key={item.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-zinc-500">Автор</div>
                          <Link
                            href={`/app/users/${encodeURIComponent(item.authorUserId)}`}
                            className="text-sm font-semibold text-zinc-900 hover:underline"
                          >
                            {item.authorFullName}
                          </Link>
                          <div className="mt-1 text-xs text-zinc-500">
                            № {item.requestNumber} | {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                          {item.comment ? (
                            <div className="mt-2 line-clamp-3 text-sm text-zinc-700">{item.comment}</div>
                          ) : null}
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${badge.bg} ${badge.text}`}>
                          {item.score}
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
