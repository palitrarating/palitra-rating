"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type ChartResp = {
  dimension: "employees" | "positions" | "markers";
  metric: "positive" | "negative" | "avg";
  bucket: "day" | "week" | "month";
  labels: Array<{ start: number; label: string }>;
  availableSeries: Array<{ id: string; name: string }>;
  series: Array<{
    id: string;
    name: string;
    values: number[];
    positiveValues: number[];
    negativeValues: number[];
    avgValues: number[];
  }>;
};

type Overview = {
  period: { days: number; fromMs: number };
  employeeRanking: Array<{
    id: string;
    fullName: string;
    positionName: string | null;
    avgScore: number | null;
    totalFeedbackCount: number;
    positiveFeedbackCount: number;
    negativeFeedbackCount: number;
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

function badgeStyleByValue(v: number) {
  if (v >= 4.5) return { bg: "bg-emerald-50", text: "text-emerald-800" };
  if (v >= 3.0) return { bg: "bg-amber-50", text: "text-amber-800" };
  return { bg: "bg-red-50", text: "text-red-700" };
}

const COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#a855f7",
  "#14b8a6",
  "#f97316",
  "#0ea5e9",
  "#22c55e",
  "#6366f1",
  "#06b6d4",
  "#84cc16",
  "#d946ef",
  "#f43f5e",
  "#8b5cf6",
  "#0d9488",
  "#fb7185",
  "#38bdf8",
  "#a3e635",
  "#eab308",
];

function LineChart({ data }: { data: ChartResp }) {
  const width = 920;
  const height = 260;
  const padding = 28;

  const containerRef = useRef<HTMLDivElement | null>(null);

  const [hovered, setHovered] = useState<null | {
    clientX: number;
    clientY: number;
    seriesName: string;
    label: string;
    positive: number;
    negative: number;
    avg: number;
  }>(null);

  const allValues = data.series.flatMap((s) => s.values);
  const max = Math.max(1, ...allValues);

  function xOf(i: number) {
    if (data.labels.length <= 1) return padding;
    const w = width - padding * 2;
    return padding + (i / (data.labels.length - 1)) * w;
  }

  function yOf(v: number) {
    const h = height - padding * 2;
    return height - padding - (v / max) * h;
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {hovered ? (
        <div
          className="pointer-events-none absolute z-10 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 shadow"
          style={{ left: hovered.clientX + 12, top: hovered.clientY + 12 }}
        >
          <div className="font-semibold">{hovered.seriesName}</div>
          <div className="text-zinc-600">{hovered.label}</div>
          <div className="mt-2 grid grid-cols-3 gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wide text-zinc-500">+</div>
              <div className="font-semibold text-emerald-700">{hovered.positive}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-zinc-500">-</div>
              <div className="font-semibold text-red-700">{hovered.negative}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-zinc-500">avg</div>
              <div className="font-semibold">{hovered.avg.toFixed(2)}</div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="w-full overflow-x-auto">
        <svg
          width={width}
          height={height}
          className="block"
          onMouseLeave={() => setHovered(null)}
        >
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#e4e4e7" />
        <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#e4e4e7" />

        {data.labels.map((l, i) => (
          <g key={l.start}>
            <circle cx={xOf(i)} cy={height - padding} r={1.5} fill="#a1a1aa" />
            <text
              x={xOf(i)}
              y={height - 8}
              textAnchor="end"
              fontSize="9"
              fill="#71717a"
              transform={`rotate(45 ${xOf(i)} ${height - 8})`}
            >
              {l.label}
            </text>
          </g>
        ))}

        {data.series.map((s, idx) => {
          const color = COLORS[idx % COLORS.length];
          const points = s.values.map((v, i) => `${xOf(i)},${yOf(v)}`).join(" ");
          return (
            <g key={s.id}>
              <polyline fill="none" stroke={color} strokeWidth={2} points={points} />
              {s.values.map((v, i) => (
                <g key={`${s.id}:${i}`}>
                  <circle cx={xOf(i)} cy={yOf(v)} r={3} fill={color} opacity={0.9} />
                  <circle
                    cx={xOf(i)}
                    cy={yOf(v)}
                    r={9}
                    fill="transparent"
                    onMouseMove={(e) => {
                      const rect = containerRef.current?.getBoundingClientRect();
                      const cx = (e as unknown as { clientX: number }).clientX;
                      const cy = (e as unknown as { clientY: number }).clientY;
                      const relX = rect ? cx - rect.left : cx;
                      const relY = rect ? cy - rect.top : cy;
                      setHovered({
                        clientX: relX,
                        clientY: relY,
                        seriesName: s.name,
                        label: data.labels[i]?.label ?? "",
                        positive: s.positiveValues[i] ?? 0,
                        negative: s.negativeValues[i] ?? 0,
                        avg: s.avgValues[i] ?? 0,
                      });
                    }}
                  />
                </g>
              ))}
            </g>
          );
        })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-700">
        {data.series.map((s, idx) => (
          <div key={s.id} className="inline-flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[idx % COLORS.length] }} />
            <span className="max-w-[240px] truncate">{s.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StatisticsClient() {
  const [dimension, setDimension] = useState<"positions" | "employees" | "markers">("positions");
  const [metric, setMetric] = useState<"positive" | "negative" | "avg">("positive");
  const [bucket, setBucket] = useState<"day" | "week" | "month">("week");

  const [employeeDays, setEmployeeDays] = useState(30);
  const [positionDays, setPositionDays] = useState(30);
  const [employeeSort, setEmployeeSort] = useState<"asc" | "desc">("desc");
  const [positionSort, setPositionSort] = useState<"asc" | "desc">("desc");

  const prevDimensionRef = useRef<typeof dimension>(dimension);

  const [selectedSeriesIds, setSelectedSeriesIds] = useState<string[]>([]);
  const [seriesQuery, setSeriesQuery] = useState("");

  const [hasInitializedSeriesSelection, setHasInitializedSeriesSelection] = useState(false);

  const [chartLoading, setChartLoading] = useState(false);
  const [chart, setChart] = useState<ChartResp | null>(null);

  const [blocksLoading, setBlocksLoading] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);

  async function loadChart(next: {
    dimension: typeof dimension;
    metric: typeof metric;
    bucket: typeof bucket;
    seriesIds: string[];
  }) {
    setChartLoading(true);
    try {
      const url = new URL("/api/director/statistics", window.location.origin);
      url.searchParams.set("dimension", next.dimension);
      url.searchParams.set("metric", next.metric);
      url.searchParams.set("bucket", next.bucket);
      if (next.seriesIds.length > 0) url.searchParams.set("seriesIds", next.seriesIds.join(","));
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      const nextChart = json as ChartResp;
      setChart(nextChart);

      if (!hasInitializedSeriesSelection) {
        setSelectedSeriesIds(nextChart.series.map((s) => s.id));
        setHasInitializedSeriesSelection(true);
      }
    } catch {
      setChart(null);
    } finally {
      setChartLoading(false);
    }
  }

  async function loadBlocks() {
    setBlocksLoading(true);
    try {
      const [employeesRes, positionsRes] = await Promise.all([
        (() => {
          const url = new URL("/api/director/overview", window.location.origin);
          url.searchParams.set("days", String(employeeDays));
          return fetch(url.toString(), { cache: "no-store" });
        })(),
        (() => {
          const url = new URL("/api/director/overview", window.location.origin);
          url.searchParams.set("days", String(positionDays));
          return fetch(url.toString(), { cache: "no-store" });
        })(),
      ]);

      const employeesJson = await employeesRes.json().catch(() => null);
      const positionsJson = await positionsRes.json().catch(() => null);
      if (!employeesRes.ok) throw new Error(employeesJson?.error || "load_failed");
      if (!positionsRes.ok) throw new Error(positionsJson?.error || "load_failed");

      const merged: Overview = {
        period: (employeesJson as Overview).period,
        employeeRanking: (employeesJson as Overview).employeeRanking,
        positionRanking: (positionsJson as Overview).positionRanking,
      };
      setOverview(merged);
    } catch {
      setOverview(null);
    } finally {
      setBlocksLoading(false);
    }
  }

  useEffect(() => {
    loadChart({ dimension, metric, bucket, seriesIds: [] });
    loadBlocks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadBlocks(), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeDays, positionDays]);

  useEffect(() => {
    const dimensionChanged = prevDimensionRef.current !== dimension;
    if (dimensionChanged) {
      prevDimensionRef.current = dimension;
      setHasInitializedSeriesSelection(false);
      setSelectedSeriesIds([]);
      setSeriesQuery("");
      const t = setTimeout(() => loadChart({ dimension, metric, bucket, seriesIds: [] }), 150);
      return () => clearTimeout(t);
    }

    if (!hasInitializedSeriesSelection) {
      const t = setTimeout(() => loadChart({ dimension, metric, bucket, seriesIds: [] }), 150);
      return () => clearTimeout(t);
    }

    if (selectedSeriesIds.length === 0) {
      if (!chart) return;
      setChart({
        ...chart,
        series: [],
      });
      return;
    }

    const t = setTimeout(() => loadChart({ dimension, metric, bucket, seriesIds: selectedSeriesIds }), 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimension, metric, bucket, selectedSeriesIds, hasInitializedSeriesSelection]);

  const metricLabel = useMemo(() => {
    if (dimension === "markers") return "Частота";
    if (metric === "positive") return "Положительные";
    if (metric === "negative") return "Отрицательные";
    return "Средняя";
  }, [metric, dimension]);

  useEffect(() => {
    if (dimension !== "markers") return;
    if (metric !== "positive") setMetric("positive");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimension]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Статистика</h1>
              <p className="mt-1 text-sm text-zinc-500">График и сводные рейтинги</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/director"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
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

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">График</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={dimension}
                onChange={(e) => setDimension(e.target.value as typeof dimension)}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value="positions">Должности</option>
                <option value="employees">Сотрудники</option>
                <option value="markers">Маркеры</option>
              </select>
              {dimension !== "markers" ? (
                <select
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as typeof metric)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value="positive">Положительные</option>
                  <option value="negative">Отрицательные</option>
                  <option value="avg">Средняя</option>
                </select>
              ) : null}
              <select
                value={bucket}
                onChange={(e) => setBucket(e.target.value as typeof bucket)}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                <option value="day">День</option>
                <option value="week">Неделя</option>
                <option value="month">Месяц</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <div className="text-xs text-zinc-500">
              {dimension === "positions"
                ? "По должностям"
                : dimension === "employees"
                  ? "По сотрудникам"
                  : "По маркерам"} · {metricLabel} · группировка: {bucket}
            </div>

            {!chartLoading && chart ? (
              <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="pt-2 text-sm font-semibold text-zinc-900">Показывать</div>
                  <div className="flex w-full flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSeriesIds(chart.availableSeries.map((s) => s.id))}
                      className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      Выбрать все
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSeriesIds([])}
                      className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      Снять все
                    </button>
                    <input
                      value={seriesQuery}
                      onChange={(e) => setSeriesQuery(e.target.value)}
                      placeholder={
                        dimension === "positions"
                          ? "Поиск должности..."
                          : dimension === "employees"
                            ? "Поиск сотрудника..."
                            : "Поиск маркера..."
                      }
                      className="w-full max-w-xs rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                    />
                  </div>
                </div>

                <div className="mt-3 max-h-[180px] overflow-auto pr-1">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {chart.availableSeries
                      .filter((s) => s.name.toLowerCase().includes(seriesQuery.trim().toLowerCase()))
                      .map((s) => {
                        const checked = selectedSeriesIds.includes(s.id);
                        return (
                          <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm text-zinc-900">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedSeriesIds((prev) => {
                                  if (e.target.checked) return Array.from(new Set([...prev, s.id]));
                                  return prev.filter((x) => x !== s.id);
                                });
                              }}
                            />
                            <span className="truncate">{s.name}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>
            ) : null}

            {chartLoading ? (
              <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
            ) : !chart || chart.series.length === 0 ? (
              <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
            ) : (
              <div className="mt-4">
                <LineChart data={chart} />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-zinc-900">Рейтинг сотрудников</h2>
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
                  onClick={() => setEmployeeSort((s) => (s === "asc" ? "desc" : "asc"))}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Сортировка: {employeeSort === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>
            <div className="mt-4 max-h-[420px] space-y-3 overflow-auto pr-1">
              {blocksLoading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : !overview || overview.employeeRanking.length === 0 ? (
                <div className="text-sm text-zinc-500">Нет данных</div>
              ) : (
                overview.employeeRanking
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
                  .slice(0, 30)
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
                              {u.positionName ?? "Без должности"} | <span className="text-emerald-700">+{u.positiveFeedbackCount}</span> /{" "}
                              <span className="text-red-700">-{u.negativeFeedbackCount}</span>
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
                  onClick={() => setPositionSort((s) => (s === "asc" ? "desc" : "asc"))}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Сортировка: {positionSort === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {blocksLoading ? (
                <div className="text-sm text-zinc-500">Загрузка...</div>
              ) : !overview || overview.positionRanking.length === 0 ? (
                <div className="text-sm text-zinc-500">Нет данных</div>
              ) : (
                overview.positionRanking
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
                            <div className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${s.bg} ${s.text}`}>{avg.toFixed(2)}</div>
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
      </div>
    </div>
  );
}
