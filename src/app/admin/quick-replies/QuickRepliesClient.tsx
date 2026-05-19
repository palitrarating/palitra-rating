"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  id: string;
  text: string;
  sentiment: "any" | "positive" | "negative";
  createdAt: number;
  updatedAt: number;
};

export default function QuickRepliesClient() {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [text, setText] = useState("");
  const [sentiment, setSentiment] = useState<"any" | "positive" | "negative">("any");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/quick-replies", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.quickReplies ?? []) as Row[]);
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
    setText("");
    setSentiment("any");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(r: Row) {
    setEditing(r);
    setText(r.text);
    setSentiment(r.sentiment ?? "any");
    setError(null);
    setModalOpen(true);
  }

  async function submit() {
    setError(null);
    const t = text.trim();
    if (!t) {
      setError("Текст обязателен");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/quick-replies/${encodeURIComponent(editing.id)}` : "/api/quick-replies", {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: t, sentiment }),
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

  async function remove(r: Row) {
    if (!confirm(`Удалить быстрый ответ “${r.text}”?`)) return;
    try {
      const res = await fetch(`/api/quick-replies/${encodeURIComponent(r.id)}`, { method: "DELETE" });
      await res.json().catch(() => null);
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
              <h1 className="text-xl font-semibold text-zinc-900">Быстрые ответы</h1>
              <p className="mt-1 text-sm text-zinc-500">Шаблоны для отзывов</p>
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
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">{r.text}</div>
                      <div className="mt-1 text-xs text-zinc-500">тип: {r.sentiment}</div>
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
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">
                    {editing ? "Редактировать быстрый ответ" : "Создать быстрый ответ"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Текст</label>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                />
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">Тип</label>
                <select
                  value={sentiment}
                  onChange={(e) => setSentiment(e.target.value as any)}
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                >
                  <option value="any">Универсальный</option>
                  <option value="positive">Позитивный (4-5)</option>
                  <option value="negative">Негативный (1-3)</option>
                </select>
              </div>

              {error ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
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
                  {saving ? "Сохраняю..." : "Сохранить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
