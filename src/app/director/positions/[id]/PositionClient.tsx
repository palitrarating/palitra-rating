"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Resp = {
  position: { id: string; name: string };
  period: { days: number; fromMs: number };
  sort: "asc" | "desc";
  employees: Array<{
    id: string;
    fullName: string;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number;
    negativeFeedbackCount: number;
  }>;
};

function badgeStyleByValue(v: number) {
  if (v >= 4.5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3.0) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

export default function PositionClient({ positionId }: { positionId: string }) {
  const [days, setDays] = useState(30);
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Resp | null>(null);

  const daysFromQuery = useMemo(() => {
    if (typeof window === "undefined") return null;
    const sp = new URLSearchParams(window.location.search);
    const v = Number(sp.get("days") ?? "");
    return Number.isFinite(v) && v >= 0 ? v : null;
  }, []);

  useEffect(() => {
    if (daysFromQuery != null) setDays(daysFromQuery);
  }, [daysFromQuery]);

  async function load(nextDays: number, nextSort: "asc" | "desc") {
    setLoading(true);
    try {
      const url = new URL(`/api/director/positions/${encodeURIComponent(positionId)}`, window.location.origin);
      url.searchParams.set("days", String(nextDays));
      url.searchParams.set("sort", nextSort);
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
    load(days, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionId, days, sort]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("days", String(days));
    window.history.replaceState(null, "", url.toString());
  }, [days]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">
                Должность: {data?.position.name ?? "..."}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">Сотрудники и рейтинг за период</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value={0}>За всё время</option>
                <option value={7}>7 дней</option>
                <option value={30}>30 дней</option>
                <option value={90}>90 дней</option>
                <option value={180}>180 дней</option>
                <option value={365}>365 дней</option>
              </select>
              <button
                type="button"
                onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Сортировка: {sort === "asc" ? "↑" : "↓"}
              </button>
              <Link
                href="/director"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Сотрудники</h2>
            <div className="text-sm text-zinc-500">{data?.employees.length ?? 0}</div>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : !data || data.employees.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4 max-h-[520px] space-y-3 overflow-auto pr-1">
              {data.employees.map((u) => {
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
                          <span className="text-emerald-700">+{u.positiveFeedbackCount}</span> /{" "}
                          <span className="text-red-700">-{u.negativeFeedbackCount}</span> | отзывов: {u.totalFeedbackCount}
                        </div>
                      </div>
                      {avg != null && s ? (
                        <div className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>{avg.toFixed(2)}</div>
                      ) : (
                        <div className="rounded-xl bg-zinc-100 px-3 py-1.5 text-sm font-semibold text-zinc-500">—</div>
                      )}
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
