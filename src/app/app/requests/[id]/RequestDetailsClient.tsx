"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Tag = { id: string; label: string; emoji: string | null };

type RatingRow = {
  id: string;
  userId: string;
  name: string;
  workRole: string;
  stars: number;
  comment: string | null;
  quickTagId: string | null;
  reasonLabel: string | null;
  reasonEmoji: string | null;
  highlights: Tag[];
};

type Resp = {
  request: {
    id: string;
    number: number;
    title: string;
    dueAt: number;
    status: string;
    closedAt: number | null;
  };
  locked?: boolean;
  myRating?: { stars: number } | null;
  participants?: Array<{ userId: string; workRole: string; name: string }>;
  avg: { stars: number | null; count: number } | null;
  ratings: RatingRow[];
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

export default function RequestDetailsClient({ requestId }: { requestId: string }) {
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(false);
  const [sort, setSort] = useState<"asc" | "desc">("asc");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/app/requests/${encodeURIComponent(requestId)}/details`, {
        cache: "no-store",
      });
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
  }, [requestId]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">
                {data ? `№${data.request.number}` : "Заявка"}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">Детали и все отзывы участников</p>
            </div>
            <Link
              href="/app/archive"
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Назад
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : !data ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4">
              <div className="text-sm font-medium text-zinc-900">{data.request.title}</div>
              <div className="mt-1 text-xs text-zinc-500">
                Статус: {data.request.status} | Закрыта: {data.request.closedAt ? new Date(data.request.closedAt).toLocaleDateString() : "—"}
              </div>
              {data.locked ? (
                <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-800">
                  Оценки других участников будут доступны после того, как ты поставишь свою оценку.
                </div>
              ) : data.avg ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2">
                  <div className="text-sm text-zinc-700">Средняя:</div>
                  {data.avg.stars != null ? (
                    (() => {
                      const s = badgeStyleByValue(data.avg.stars);
                      return (
                        <div className={`inline-flex rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                          {data.avg.stars.toFixed(2)} ★
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-sm font-semibold text-zinc-500">—</div>
                  )}
                  <div className="text-sm text-zinc-700">({data.avg.count} оценок)</div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {data ? (
          <>
            <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-zinc-900">Отзывы</h2>
                {!data.locked ? (
                  <button
                    type="button"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
                  >
                    Сортировка: {sort === "asc" ? "↑" : "↓"}
                  </button>
                ) : null}
              </div>
              <div className="mt-4 space-y-3">
                {data.locked ? (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700">
                    Сначала поставь свою оценку, чтобы увидеть отзывы других.
                  </div>
                ) : data.ratings.length === 0 ? (
                  <div className="text-sm text-zinc-500">Пока никто не оценил</div>
                ) : (
                  data.ratings
                    .slice()
                    .sort((a, b) => (sort === "asc" ? a.stars - b.stars : b.stars - a.stars))
                    .map((r) => {
                      const s = badgeStyleByStars(r.stars);
                      return (
                        <div key={r.id} className="relative rounded-xl border border-zinc-200 bg-white p-4">
                          <div className="relative min-w-0">
                            <div className={`absolute right-0 top-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>
                              {r.stars} ★
                            </div>
                            <div className="flex items-start justify-between gap-3 pr-28">
                              <div>
                                <div className="text-sm font-semibold text-zinc-900">{r.name}</div>
                                <div className="mt-1 text-xs text-zinc-500">{r.workRole}</div>
                              </div>
                            </div>
                          </div>

                          {r.reasonLabel || r.highlights.length ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {r.reasonLabel ? (
                                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                                  {r.reasonEmoji ? `${r.reasonEmoji} ` : ""}
                                  {r.reasonLabel}
                                </span>
                              ) : null}
                              {r.highlights.map((h) => (
                                <span
                                  key={h.id}
                                  className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                                >
                                  {h.emoji ? `${h.emoji} ` : ""}
                                  {h.label}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          {r.comment ? (
                            <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-800">
                              {r.comment}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
