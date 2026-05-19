"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  id: string;
  number: number;
  title: string;
  dueAt: number;
  closedAt: number | null;
  avgStars: number | null;
  myStars: number | null;
  myQuickTagLabel?: string | null;
  myQuickTagEmoji?: string | null;
};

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

export default function ArchiveClient() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [sort, setSort] = useState<"asc" | "desc">("asc");

  async function load(nextQ: string) {
    setLoading(true);
    try {
      const url = new URL("/api/app/archive", window.location.origin);
      if (nextQ.trim()) url.searchParams.set("q", nextQ.trim());
      const res = await fetch(url.toString(), { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "load_failed");
      setRows((data?.requests ?? []) as Row[]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load("");
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Архив</h1>
              <p className="mt-1 text-sm text-zinc-500">Закрытые заявки, где ты участвовал</p>
            </div>
            <Link
              href="/app"
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Назад
            </Link>
          </div>

          <div className="mt-5">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
              placeholder="Поиск по номеру или названию"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Заявки</h2>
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
            <div className="mt-4 text-sm text-zinc-500">Пока пусто</div>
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
                    href={`/app/requests/${encodeURIComponent(r.id)}`}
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
                        <div className="mt-1 text-xs text-zinc-500">моя: {r.myStars ?? "—"}</div>
                      </div>

                      <div className="pr-28">
                        <div className="flex flex-wrap items-center gap-2">
                          {r.myQuickTagLabel ? (
                            (() => {
                              const s =
                                r.myStars != null
                                  ? badgeStyleByStars(r.myStars)
                                  : { bg: "bg-zinc-100", text: "text-zinc-800" };
                              return (
                                <div className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>
                                  {r.myQuickTagEmoji ? `${r.myQuickTagEmoji} ` : ""}
                                  {r.myQuickTagLabel}
                                </div>
                              );
                            })()
                          ) : null}
                          <div className="text-sm font-semibold text-zinc-900">№{r.number}</div>
                        </div>
                        <div className="mt-1 truncate text-sm text-zinc-800">{r.title}</div>
                        <div className="mt-1 text-xs text-zinc-500">
                          Закрыта: {r.closedAt ? new Date(r.closedAt).toLocaleDateString() : "—"}
                        </div>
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
