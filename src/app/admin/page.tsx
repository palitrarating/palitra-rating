"use client";

import Link from "next/link";

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold text-zinc-900">Админ</h1>
              <p className="text-sm text-zinc-500">Разделы управления системой отзывов</p>
            </div>

            <div className="flex items-center gap-2">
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

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Link
            href="/admin/feedback"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Отзывы</div>
            <div className="mt-1 text-sm text-zinc-500">Модерация, поиск, удаление</div>
          </Link>

          <Link
            href="/admin/board-posts"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Доска: записи</div>
            <div className="mt-1 text-sm text-zinc-500">Модерация и удаление объявлений</div>
          </Link>

          <Link
            href="/admin/users"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Пользователи</div>
            <div className="mt-1 text-sm text-zinc-500">Создание и управление пользователями</div>
          </Link>

          <Link
            href="/admin/positions"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Должности</div>
            <div className="mt-1 text-sm text-zinc-500">Справочник должностей</div>
          </Link>

          <Link
            href="/admin/board-categories"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Доска: категории</div>
            <div className="mt-1 text-sm text-zinc-500">Справочник категорий объявлений</div>
          </Link>

          <Link
            href="/admin/quick-replies"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Быстрые ответы</div>
            <div className="mt-1 text-sm text-zinc-500">Шаблоны для отзывов</div>
          </Link>

          <Link
            href="/admin/registration-requests"
            className="block rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:bg-zinc-50"
          >
            <div className="text-lg font-semibold text-zinc-900">Заявки на регистрацию</div>
            <div className="mt-1 text-sm text-zinc-500">Одобрение и отклонение заявок</div>
          </Link>
        </div>
      </div>
    </div>
  );
}
