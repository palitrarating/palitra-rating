"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

function badgeStyleByValue(v: number) {
  if (v >= 4.5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3.0) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

function barStyleByValue(v: number) {
  if (v >= 4.5) return "bg-emerald-500";
  if (v >= 3.0) return "bg-amber-500";
  return "bg-red-500";
}

type Overview = {
  period: { days: number; fromMs: number };
  employeeRanking: Array<{
    id: string;
    lastName: string;
    firstName: string;
    middleName: string | null;
    fullName: string;
    positionName: string | null;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number;
    negativeFeedbackCount: number;
  }>;
  latestFeedback: Array<{
    id: string;
    requestNumber: string;
    score: number;
    comment: string | null;
    createdAt: number;
    authorUserId: string;
    authorFullName: string;
    targetUserId: string;
    targetFullName: string;
  }>;
  positionRanking: Array<{
    id: string;
    name: string;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number;
    negativeFeedbackCount: number;
  }>;
};

export default function DirectorClient() {
  const [employeeDays, setEmployeeDays] = useState(30);
  const [positionDays, setPositionDays] = useState(30);
  const [latestDays, setLatestDays] = useState(30);

  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [positionLoading, setPositionLoading] = useState(false);
  const [latestLoading, setLatestLoading] = useState(false);

  const [employeeData, setEmployeeData] = useState<Pick<Overview, "period" | "employeeRanking"> | null>(null);
  const [positionData, setPositionData] = useState<Pick<Overview, "period" | "positionRanking"> | null>(null);
  const [latestData, setLatestData] = useState<Pick<Overview, "period" | "latestFeedback"> | null>(null);

  const [employeeSort, setEmployeeSort] = useState<"asc" | "desc">("desc");
  const [positionSort, setPositionSort] = useState<"asc" | "desc">("desc");

  async function loadEmployees(nextDays: number) {
    setEmployeeLoading(true);
    try {
      const url = new URL("/api/director/overview", window.location.origin);
      url.searchParams.set("days", String(nextDays));
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      const ov = json as Overview;
      setEmployeeData({ period: ov.period, employeeRanking: ov.employeeRanking });
    } catch {
      setEmployeeData(null);
    } finally {
      setEmployeeLoading(false);
    }
  }

  async function loadPositions(nextDays: number) {
    setPositionLoading(true);
    try {
      const url = new URL("/api/director/overview", window.location.origin);
      url.searchParams.set("days", String(nextDays));
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      const ov = json as Overview;
      setPositionData({ period: ov.period, positionRanking: ov.positionRanking });
    } catch {
      setPositionData(null);
    } finally {
      setPositionLoading(false);
    }
  }

  async function loadLatest(nextDays: number) {
    setLatestLoading(true);
    try {
      const url = new URL("/api/director/overview", window.location.origin);
      url.searchParams.set("days", String(nextDays));
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      const ov = json as Overview;
      setLatestData({ period: ov.period, latestFeedback: ov.latestFeedback });
    } catch {
      setLatestData(null);
    } finally {
      setLatestLoading(false);
    }
  }

  useEffect(() => {
    loadEmployees(employeeDays);
    loadPositions(positionDays);
    loadLatest(latestDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadEmployees(employeeDays), 150);
    return () => clearTimeout(t);
  }, [employeeDays]);

  useEffect(() => {
    const t = setTimeout(() => loadPositions(positionDays), 150);
    return () => clearTimeout(t);
  }, [positionDays]);

  useEffect(() => {
    const t = setTimeout(() => loadLatest(latestDays), 150);
    return () => clearTimeout(t);
  }, [latestDays]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Директор</h1>
              <p className="mt-1 text-sm text-zinc-500">Рейтинг сотрудников, отзывы и рейтинг должностей</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/director/statistics"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Статистика
              </Link>
              <Link
                href="/director/manage"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Доска
              </Link>
              <Link
                href={`/director/me?days=${employeeDays}`}
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Мои оценки
              </Link>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Выход
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">Общий рейтинг сотрудников</h2>
              <div className="flex items-center gap-2">
                <select
                  value={employeeDays}
                  onChange={(e) => setEmployeeDays(Number(e.target.value))}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value={0}>Все время</option>
                  <option value={7}>Неделя</option>
                  <option value={30}>Месяц</option>
                  <option value={365}>Год</option>
                </select>
                <button
                  type="button"
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                  onClick={() => setEmployeeSort((s) => (s === "asc" ? "desc" : "asc"))}
                >
                  Сортировка: {employeeSort === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>

            <div className="mt-4 max-h-[420px] space-y-3 overflow-auto pr-1">
              {employeeLoading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : !employeeData || employeeData.employeeRanking.length === 0 ? (
                <div className="text-sm text-zinc-500">Нет данных</div>
              ) : (
                employeeData.employeeRanking
                  .slice()
                  .sort((a, b) => {
                    const av = a.avgScore ?? -1;
                    const bv = b.avgScore ?? -1;
                    const ap = a.positiveFeedbackCount;
                    const bp = b.positiveFeedbackCount;
                    const ad = a.positiveFeedbackCount - a.negativeFeedbackCount;
                    const bd = b.positiveFeedbackCount - b.negativeFeedbackCount;
                    const res = bv - av || bp - ap || bd - ad;
                    return employeeSort === "asc" ? -res : res;
                  })
                  .map((u) => {
                    const avg = u.avgScore;
                    const s = avg != null ? badgeStyleByValue(avg) : null;
                    return (
                      <Link
                        key={u.id}
                        href={`/director/users/${encodeURIComponent(u.id)}`}
                        className="block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-zinc-900">{u.fullName}</div>
                            <div className="mt-1 text-xs text-zinc-500">
                              {u.positionName ?? "Без должности"} |{" "}
                              <span className="text-emerald-700">+{u.positiveFeedbackCount}</span> /{" "}
                              <span className="text-red-700">-{u.negativeFeedbackCount}</span>
                            </div>
                          </div>
                          {avg != null && s ? (
                            <div className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                              {avg.toFixed(2)}
                            </div>
                          ) : (
                            <div className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-500">—</div>
                          )}
                        </div>
                      </Link>
                    );
                  })
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">Рейтинг должностей</h2>
              <div className="flex items-center gap-2">
                <select
                  value={positionDays}
                  onChange={(e) => setPositionDays(Number(e.target.value))}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value={0}>Все время</option>
                  <option value={7}>Неделя</option>
                  <option value={30}>Месяц</option>
                  <option value={365}>Год</option>
                </select>
                <button
                  type="button"
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                  onClick={() => setPositionSort((s) => (s === "asc" ? "desc" : "asc"))}
                >
                  Сортировка: {positionSort === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {positionLoading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : !positionData || positionData.positionRanking.length === 0 ? (
                <div className="text-sm text-zinc-500">Нет данных</div>
              ) : (
                positionData.positionRanking
                  .slice()
                  .sort((a, b) => {
                    const av = a.avgScore ?? -1;
                    const bv = b.avgScore ?? -1;
                    const ap = a.positiveFeedbackCount;
                    const bp = b.positiveFeedbackCount;
                    const ad = a.positiveFeedbackCount - a.negativeFeedbackCount;
                    const bd = b.positiveFeedbackCount - b.negativeFeedbackCount;
                    const res = bv - av || bp - ap || bd - ad;
                    return positionSort === "asc" ? -res : res;
                  })
                  .map((p) => {
                    const avg = p.avgScore;
                    const s = avg != null ? badgeStyleByValue(avg) : null;
                    return (
                      <Link
                        key={p.id}
                        href={`/director/positions/${encodeURIComponent(p.id)}?days=${positionDays}`}
                        className="block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-zinc-900">{p.name}</div>
                            <div className="mt-1 text-xs text-zinc-500">
                              <span className="text-emerald-700">+{p.positiveFeedbackCount}</span> /{" "}
                              <span className="text-red-700">-{p.negativeFeedbackCount}</span> | отзывов: {p.totalFeedbackCount}
                            </div>
                          </div>
                          {avg != null && s ? (
                            <div className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                              {avg.toFixed(2)}
                            </div>
                          ) : (
                            <div className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-500">—</div>
                          )}
                        </div>
                      </Link>
                    );
                  })
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Последние отзывы на сотрудников</h2>
            <select
              value={latestDays}
              onChange={(e) => setLatestDays(Number(e.target.value))}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              <option value={0}>Все время</option>
              <option value={7}>Неделя</option>
              <option value={30}>Месяц</option>
              <option value={365}>Год</option>
            </select>
          </div>

          <div className="mt-4">
            {latestLoading ? (
              <div className="text-sm text-zinc-500">Загрузка...</div>
            ) : !latestData || latestData.latestFeedback.length === 0 ? (
              <div className="text-sm text-zinc-500">Нет данных</div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {latestData.latestFeedback.slice(0, 30).map((f) => {
                  const s = badgeStyleByValue(f.score);
                  return (
                    <div key={f.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/director/users/${encodeURIComponent(f.targetUserId)}`}
                            className="text-sm font-semibold text-zinc-900 hover:underline"
                          >
                            {f.targetFullName}
                          </Link>
                          <div className="mt-1 text-xs text-zinc-500">
                            Автор:{" "}
                            <Link
                              href={`/director/users/${encodeURIComponent(f.authorUserId)}`}
                              className="text-zinc-700 hover:underline"
                            >
                              {f.authorFullName}
                            </Link>
                          </div>
                          <div className="mt-1 text-xs text-zinc-500">
                            № {f.requestNumber} | {new Date(f.createdAt).toLocaleDateString()}
                          </div>
                          {f.comment ? <div className="mt-2 line-clamp-3 text-sm text-zinc-700">{f.comment}</div> : null}
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>{f.score}</div>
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
