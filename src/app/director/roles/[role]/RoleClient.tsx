"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Resp = {
  role: string;
  period: { days: number; fromMs: number };
  overall: { avgStars: number | null; ratingsCount: number };
  requests: Array<{
    id: string;
    number: number;
    title: string;
    closedAt: number;
    avgStars: number | null;
    ratingsCount: number;
  }>;
  employees: Array<{
    id: string;
    name: string;
    avgStars: number | null;
    ratingsCount: number;
  }>;
};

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

export default function RoleClient({ role }: { role: string }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Resp | null>(null);
  const [days, setDays] = useState(30);
  const [reqSort, setReqSort] = useState<"asc" | "desc">("asc");
  const [empSort, setEmpSort] = useState<"asc" | "desc">("asc");

  async function load() {
    setLoading(true);
    try {
      const url = new URL(`/api/director/roles/${encodeURIComponent(role)}`, window.location.origin);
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
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const v = Number(sp.get("days") ?? "30");
    setDays(Number.isFinite(v) && v >= 0 ? v : 30);
  }, [role]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, days]);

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
              <h1 className="text-xl font-semibold text-zinc-900">Роль: {role}</h1>
              <p className="mt-1 text-sm text-zinc-500">Период: {days} дней</p>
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
              </select>
              <Link
                href="/director"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50 px-4 py-3">
            <div className="text-sm text-zinc-700">Средняя по роли:</div>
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

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">Заявки</h2>
              <button
                type="button"
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                onClick={() => setReqSort((s) => (s === "asc" ? "desc" : "asc"))}
              >
                Сортировка: {reqSort === "asc" ? "↑" : "↓"}
              </button>
            </div>
            {loading ? (
              <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
            ) : !data || data.requests.length === 0 ? (
              <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.requests
                  .slice()
                  .sort((a, b) => {
                    const av = a.avgStars ?? 0;
                    const bv = b.avgStars ?? 0;
                    return reqSort === "asc" ? av - bv : bv - av;
                  })
                  .map((r) => {
                  const v = r.avgStars ?? 0;
                  const pct = Math.max(0, Math.min(100, (v / 5) * 100));
                  const s = badgeStyleByValue(v);
                  return (
                    <Link
                      key={r.id}
                      href={`/director/requests/${encodeURIComponent(r.id)}`}
                      className="block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-900">№{r.number}</div>
                          <div className="mt-1 truncate text-sm text-zinc-800">{r.title}</div>
                          <div className="mt-1 text-xs text-zinc-500">
                            Закрыта: {new Date(r.closedAt).toLocaleDateString()} | оценок: {r.ratingsCount}
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                            <div className={`h-2 ${barStyleByValue(v)}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                          {r.avgStars != null ? r.avgStars.toFixed(2) : "—"}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">Сотрудники</h2>
              <button
                type="button"
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                onClick={() => setEmpSort((s) => (s === "asc" ? "desc" : "asc"))}
              >
                Сортировка: {empSort === "asc" ? "↑" : "↓"}
              </button>
            </div>
            {loading ? (
              <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
            ) : !data || data.employees.length === 0 ? (
              <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.employees
                  .slice()
                  .sort((a, b) => {
                    const av = a.avgStars ?? 0;
                    const bv = b.avgStars ?? 0;
                    return empSort === "asc" ? av - bv : bv - av;
                  })
                  .map((e) => {
                  const v = e.avgStars ?? 0;
                  const pct = Math.max(0, Math.min(100, (v / 5) * 100));
                  const s = badgeStyleByValue(v);
                  return (
                    <Link
                      key={e.id}
                      href={`/director/employees/${encodeURIComponent(e.id)}?days=${days}`}
                      className="block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-900">{e.name}</div>
                          <div className="mt-1 text-xs text-zinc-500">оценок: {e.ratingsCount}</div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                            <div className={`h-2 ${barStyleByValue(v)}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                          {e.avgStars != null ? e.avgStars.toFixed(2) : "—"}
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
    </div>
  );
}
