"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PostRow = {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  categoryId: string;
  categoryName: string;
  authorUserId: string;
  authorFullName: string;
  targets: string;
};

export default function BoardPostsClient() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("desc");

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<PostRow[]>([]);

  async function load(nextQ: string, nextSort: typeof sort) {
    setLoading(true);
    try {
      const url = new URL("/api/admin/board/posts", window.location.origin);
      if (nextQ.trim()) url.searchParams.set("q", nextQ.trim());
      url.searchParams.set("sort", nextSort);
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.posts ?? []) as PostRow[]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load("", sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q, sort), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sort]);

  async function remove(row: PostRow) {
    if (!confirm("Удалить запись?")) return;
    try {
      const res = await fetch(`/api/admin/board/posts/${encodeURIComponent(row.id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        alert(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      await load(q, sort);
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Записи доски</h1>
              <p className="mt-1 text-sm text-zinc-500">Модерация и удаление объявлений</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin"
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Выход
                </button>
              </form>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск по тексту"
              className="w-full max-w-xs rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
            />
            <button
              type="button"
              onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Дата: {sort === "asc" ? "↑" : "↓"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          {loading ? (
            <div className="text-sm text-zinc-500">Загрузка...</div>
          ) : rows.length === 0 ? (
            <div className="text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="space-y-3">
              {rows.map((p) => (
                <div key={p.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-zinc-500">
                        {new Date(p.createdAt).toLocaleString()} · {p.categoryName}
                      </div>
                      <div className="mt-1 text-xs text-zinc-500">Автор: {p.authorFullName}</div>
                      <div className="mt-1 text-xs text-zinc-500">Отделы: {p.targets || "—"}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(p)}
                      className="rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      Удалить
                    </button>
                  </div>
                  <div className="mt-2 whitespace-pre-wrap text-sm text-zinc-800">{p.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
