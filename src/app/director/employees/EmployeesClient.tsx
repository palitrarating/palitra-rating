"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  id: string;
  name: string;
  defaultWorkRole: string | null;
  avgStars: number | null;
  ratingsCount: number;
};

function badgeStyleByValue(v: number) {
  if (v >= 4.5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3.0) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

export default function EmployeesClient() {
  const [days, setDays] = useState(30);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [sort, setSort] = useState<"asc" | "desc">("asc");

  async function load(nextDays: number, nextQ: string) {
    setLoading(true);
    try {
      const url = new URL("/api/director/employees", window.location.origin);
      url.searchParams.set("days", String(nextDays));
      if (nextQ.trim()) url.searchParams.set("q", nextQ.trim());
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.employees ?? []) as Row[]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(days, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(days, q), 250);
    return () => clearTimeout(t);
  }, [days, q]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Сотрудники</h1>
              <p className="mt-1 text-sm text-zinc-500">Средние оценки по сотрудникам за период</p>
            </div>
            <Link
              href="/director"
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Назад
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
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
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
              placeholder="Поиск"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Сотрудники</h2>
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
          ) : rows.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4 space-y-3">
              {rows
                .slice()
                .sort((a, b) => {
                  const av = a.avgStars;
                  const bv = b.avgStars;
                  if (av == null && bv == null) return 0;
                  if (av == null) return 1;
                  if (bv == null) return -1;
                  return sort === "asc" ? av - bv : bv - av;
                })
                .map((r) => (
                  <Link
                    key={r.id}
                    href={`/director/employees/${encodeURIComponent(r.id)}?days=${days}`}
                    className="relative block rounded-xl border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
                  >
                    <div className="relative min-w-0">
                      <div className="absolute right-0 top-0 text-right">
                        {r.avgStars != null ? (
                          <div
                            className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${
                              badgeStyleByValue(r.avgStars).bg
                            } ${badgeStyleByValue(r.avgStars).text}`}
                          >
                            {r.avgStars.toFixed(2)} ★
                          </div>
                        ) : (
                          <div className="text-sm font-semibold text-zinc-500">—</div>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-3 pr-28">
                        <div>
                          <div className="text-sm font-semibold text-zinc-900">{r.name}</div>
                          <div className="mt-1 text-xs text-zinc-500">{r.defaultWorkRole ?? "—"}</div>
                        </div>
                        <div className="mt-1 text-xs text-zinc-500">оценок: {r.ratingsCount}</div>
                      </div>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
