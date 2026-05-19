"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type CategoryRow = { id: string; name: string };
type PositionRow = { id: string; name: string };

type PostRow = {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  categoryId: string;
  categoryName: string;
  targets: string;
};

export default function ManageClient() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("desc");

  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState<PostRow[]>([]);

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [targetQuery, setTargetQuery] = useState("");
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState<string>("");
  const [text, setText] = useState("");

  async function load() {
    setLoading(true);
    try {
      const url = new URL("/api/director/board/posts", window.location.origin);
      if (q.trim()) url.searchParams.set("q", q.trim());
      url.searchParams.set("sort", sort);
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setPosts((json?.posts ?? []) as PostRow[]);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadRefs() {
    try {
      const [cRes, pRes] = await Promise.all([
        fetch("/api/board/categories", { cache: "no-store" }),
        fetch("/api/positions", { cache: "no-store" }),
      ]);
      const cJson = await cRes.json().catch(() => null);
      const pJson = await pRes.json().catch(() => null);

      setCategories((cRes.ok ? (cJson?.categories ?? []) : []) as CategoryRow[]);
      setPositions((pRes.ok ? (pJson?.positions ?? []) : []) as PositionRow[]);
    } catch {
      setCategories([]);
      setPositions([]);
    }
  }

  useEffect(() => {
    loadRefs();
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sort]);

  const filteredPositions = useMemo(() => {
    const s = targetQuery.trim().toLowerCase();
    if (!s) return positions;
    return positions.filter((p) => p.name.toLowerCase().includes(s));
  }, [positions, targetQuery]);

  const allTargetsSelected = useMemo(() => {
    if (positions.length === 0) return false;
    return targetIds.length === positions.length;
  }, [positions, targetIds]);

  function openCreate() {
    setCreateError(null);
    setTargetQuery("");
    setTargetIds([]);
    setCategoryId(categories[0]?.id ?? "");
    setText("");
    setModalOpen(true);
  }

  async function submitCreate() {
    setCreateError(null);
    const t = text.trim();
    if (!t) {
      setCreateError("Текст обязателен");
      return;
    }
    if (!categoryId) {
      setCreateError("Выбери категорию");
      return;
    }
    if (targetIds.length === 0) {
      setCreateError("Выбери хотя бы один отдел");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/director/board/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId,
          text: t,
          targetPositionIds: targetIds,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setCreateError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setModalOpen(false);
      await load();
    } catch {
      setCreateError("network_error");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Управление</h1>
              <p className="mt-1 text-sm text-zinc-500">Доска объявлений</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/director"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Главная
              </Link>
              <Link
                href="/director/statistics"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Статистика
              </Link>
              <Link
                href="/director/me?days=30"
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

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Доска</h2>
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 md:flex-nowrap">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Поиск по тексту"
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 md:w-72"
              />
              <button
                type="button"
                onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Дата: {sort === "asc" ? "↑" : "↓"}
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Создать новое
              </button>
            </div>
          </div>

          <div className="mt-4">
            {loading ? (
              <div className="text-sm text-zinc-500">Загрузка...</div>
            ) : posts.length === 0 ? (
              <div className="text-sm text-zinc-500">Нет записей</div>
            ) : (
              <div className="space-y-3">
                {posts.map((p) => (
                  <div key={p.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-zinc-500">
                          {new Date(p.createdAt).toLocaleString()} · {p.categoryName}
                        </div>
                        <div className="mt-1 text-xs text-zinc-500">Отделы: {p.targets || "—"}</div>
                      </div>
                    </div>
                    <div className="mt-2 whitespace-pre-wrap text-sm text-zinc-800">{p.text}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {modalOpen ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="text-lg font-semibold text-zinc-900">Создать запись</div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-zinc-700">Целевые отделы</label>
                  <input
                    value={targetQuery}
                    onChange={(e) => setTargetQuery(e.target.value)}
                    placeholder="Поиск отдела..."
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                  />
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setTargetIds(allTargetsSelected ? [] : positions.map((p) => p.id))}
                      className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      Выбрать все
                    </button>
                  </div>
                  <div className="mt-2 max-h-[220px] overflow-auto rounded-xl border border-zinc-200 bg-white p-2">
                    <div className="space-y-2">
                      {filteredPositions.map((pos) => {
                        const checked = targetIds.includes(pos.id);
                        return (
                          <label key={pos.id} className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-zinc-50">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setTargetIds((prev) => {
                                  if (e.target.checked) return Array.from(new Set([...prev, pos.id]));
                                  return prev.filter((x) => x !== pos.id);
                                });
                              }}
                            />
                            <span className="text-sm text-zinc-900">{pos.name}</span>
                          </label>
                        );
                      })}
                      {filteredPositions.length === 0 ? (
                        <div className="px-2 py-2 text-sm text-zinc-500">Нет совпадений</div>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-zinc-700">Категория</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <label className="mt-4 block text-sm font-medium text-zinc-700">Текст</label>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={8}
                    className="mt-2 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                  />
                </div>
              </div>

              {createError ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{createError}</div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={creating}
                  onClick={submitCreate}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {creating ? "Сохранение..." : "Создать"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
