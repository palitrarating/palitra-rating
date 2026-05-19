import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default async function DirectorSettingsPage() {
  notFound();
  await requireRole(["director"]);

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Профиль</h1>
              <p className="mt-1 text-sm text-zinc-500">Настройки аккаунта</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/director"
                className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Назад
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <h2 className="text-lg font-semibold text-zinc-900">Выход</h2>
          <p className="mt-1 text-sm text-zinc-500">Завершить сессию на этом устройстве</p>

          <form action="/api/auth/logout" method="post" className="mt-4">
            <button
              type="submit"
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700"
            >
              Выйти
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
