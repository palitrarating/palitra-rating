"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type CategoryRow = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export default function BoardCategoriesClient() {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<CategoryRow[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/board/categories", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.categories ?? []) as CategoryRow[]);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setName("");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: CategoryRow) {
    setEditing(row);
    setName(row.name);
    setError(null);
    setModalOpen(true);
  }

  async function submit() {
    setError(null);
    const n = name.trim();
    if (!n) {
      setError("Название обязательно");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/board/categories/${encodeURIComponent(editing.id)}` : "/api/board/categories", {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: n }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setModalOpen(false);
      await load();
    } catch {
      setError("network_error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: CategoryRow) {
    if (!confirm(`Удалить категорию “${row.name}”?`)) return;
    try {
      const res = await fetch(`/api/board/categories/${encodeURIComponent(row.id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        alert(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      await load();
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
              <h1 className="text-xl font-semibold text-zinc-900">Категории доски</h1>
              <p className="mt-1 text-sm text-zinc-500">Управление категориями объявлений</p>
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
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Создать
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Список</h2>
            <button
              type="button"
              onClick={load}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
            >
              Обновить
            </button>
          </div>

          {loading ? (
            <div className="mt-4 text-sm text-zinc-500">Загрузка...</div>
          ) : rows.length === 0 ? (
            <div className="mt-4 text-sm text-zinc-500">Нет данных</div>
          ) : (
            <div className="mt-4 space-y-3">
              {rows.map((r) => (
                <div key={r.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">{r.name}</div>
                      <div className="mt-1 text-xs text-zinc-500">id: {r.id}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                      >
                        Редактировать
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(r)}
                        className="rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {modalOpen ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="text-lg font-semibold text-zinc-900">{editing ? "Редактировать категорию" : "Создать категорию"}</div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Название</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                />
              </div>

              {error ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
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
                  disabled={saving}
                  onClick={submit}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? "Сохранение..." : "Сохранить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
