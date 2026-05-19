"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

function badgeStyleByStars(stars: number) {
  if (stars >= 5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (stars >= 3) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

function badgeStyleByValue(v: number) {
  if (v >= 4.5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3.0) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

type Resp = {
  period: { days: number; fromMs: number };
  user: { id: string; name: string; defaultWorkRole: string | null };
  overall: { avgStars: number | null; ratingsCount: number };
  ratings: Array<{
    id: string;
    stars: number;
    comment: string | null;
    updatedAt: number;
    requestId: string;
    number: number;
    title: string;
    closedAt: number;
    workRole: string;
    reasonLabel: string | null;
    reasonEmoji: string | null;
  }>;
};

export default function EmployeeClient({ userId }: { userId: string }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Resp | null>(null);
  const [sort, setSort] = useState<"asc" | "desc">("asc");

  const days = useMemo(() => {
    if (typeof window === "undefined") return 30;
    const sp = new URLSearchParams(window.location.search);
    const v = Number(sp.get("days") ?? "30");
    return Number.isFinite(v) && v > 0 ? v : 30;
  }, []);

  async function load() {
    setLoading(true);
    try {
      const url = new URL(`/api/director/employees/${encodeURIComponent(userId)}`, window.location.origin);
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
  }, [userId]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">{data?.user.name ?? "Сотрудник"}</h1>
              <p className="mt-1 text-sm text-zinc-500">
                {data?.user.defaultWorkRole ?? "—"} | период: {days} дней
              </p>
            </div>
            <Link
              href="/director/employees"
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Назад
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50 px-4 py-3">
            <div className="text-sm text-zinc-700">Средняя:</div>
            {data?.overall.avgStars != null ? (
              (() => {
                const s = badgeStyleByValue(data.overall.avgStars);
                return (
                  <div className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                    {data.overall.avgStars.toFixed(2)} ★
                  </div>
                );
              })()
            ) : (
              <div className="text-sm font-semibold text-zinc-500">—</div>
            )}
            <div className="text-sm text-zinc-700">({data?.overall.ratingsCount ?? 0} оценок)</div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Оценки</h2>
            <button
              type="button"
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
            >
              Сортировка: {sort === "asc" ? "↑" : "↓"}
            </button>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : !data || data.ratings.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет оценок за период</div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.ratings
                .slice()
                .sort((a, b) => (sort === "asc" ? a.stars - b.stars : b.stars - a.stars))
                .map((r) => {
                  const s = badgeStyleByStars(r.stars);
                  return (
                    <Link
                      key={r.id}
                      href={`/director/requests/${encodeURIComponent(r.requestId)}`}
                      className="relative block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                    >
                      <div className="relative min-w-0">
                        <div className={`absolute right-0 top-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                          {r.stars} ★
                        </div>
                        <div className="flex items-start justify-between gap-3 pr-28">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-zinc-900">№{r.number}</div>
                            <div className="mt-1 truncate text-sm text-zinc-800">{r.title}</div>
                            <div className="mt-1 text-xs text-zinc-500">
                              Закрыта: {new Date(r.closedAt).toLocaleDateString()} | роль: {r.workRole}
                            </div>
                            {r.reasonLabel ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                                  {r.reasonEmoji ? `${r.reasonEmoji} ` : ""}
                                  {r.reasonLabel}
                                </span>
                              </div>
                            ) : null}
                            {r.comment ? (
                              <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-800">
                                {r.comment}
                              </div>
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
