import Link from "next/link";

import RegistrationRequestsClient from "./RegistrationRequestsClient";

export default function RegistrationRequestsPage() {
  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Заявки на регистрацию</h1>
              <p className="mt-1 text-sm text-zinc-500">Управление заявками на регистрацию пользователей</p>
            </div>
            <Link
              href="/admin"
              className="inline-flex rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              Назад
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <RegistrationRequestsClient />
        </div>
      </div>
    </div>
  );
}
