"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PositionRow = { id: string; name: string; createdAt: number; updatedAt: number };

type UserRow = {
  id: string;
  login: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: "employee" | "director" | "admin";
  positionId: string | null;
  positionName: string | null;
  createdAt: number;
  updatedAt: number;
  fullName: string;
};

export default function UsersClient() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [lastName, setLastName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [role, setRole] = useState<UserRow["role"]>("employee");
  const [positionId, setPositionId] = useState<string>("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [passwordTarget, setPasswordTarget] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function load(nextQ: string) {
    setLoading(true);
    try {
      const url = new URL("/api/admin/users", window.location.origin);
      if (nextQ.trim()) url.searchParams.set("q", nextQ.trim());
      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "load_failed");
      setRows((json?.users ?? []) as UserRow[]);

      const posRes = await fetch("/api/positions", { cache: "no-store" });
      const posJson = await posRes.json().catch(() => null);
      if (posRes.ok) setPositions((posJson?.positions ?? []) as PositionRow[]);
      else setPositions([]);
    } catch {
      setRows([]);
      setPositions([]);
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

  function openCreate() {
    setEditing(null);
    setLogin("");
    setPassword("");
    setLastName("");
    setFirstName("");
    setMiddleName("");
    setRole("employee");
    setPositionId("");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(u: UserRow) {
    setEditing(u);
    setLogin(u.login);
    setPassword("");
    setLastName(u.lastName);
    setFirstName(u.firstName);
    setMiddleName(u.middleName ?? "");
    setRole(u.role);
    setPositionId(u.positionId ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function submit() {
    setError(null);
    const body: any = {
      login: login.trim(),
      lastName: lastName.trim(),
      firstName: firstName.trim(),
      middleName: middleName.trim() || undefined,
      role,
      positionId: positionId ? positionId : null,
    };

    if (!body.login || !body.lastName || !body.firstName) {
      setError("Заполни логин/фамилию/имя");
      return;
    }

    if (!editing) {
      if (!password.trim()) {
        setError("Пароль обязателен при создании");
        return;
      }
      body.password = password;
    } else {
      if (password.trim()) body.password = password;
    }

    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/admin/users/${encodeURIComponent(editing.id)}` : "/api/admin/users", {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setModalOpen(false);
      await load(q);
    } catch {
      setError("network_error");
    } finally {
      setSaving(false);
    }
  }

  async function submitDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setDeleteError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setDeleteTarget(null);
      await load(q);
    } catch {
      setDeleteError("network_error");
    } finally {
      setDeleting(false);
    }
  }

  async function submitPasswordChange() {
    if (!passwordTarget || !newPassword.trim()) return;
    setPasswordError(null);
    setPasswordSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(passwordTarget.id)}/change-password`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPassword: newPassword.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setPasswordError(json?.error ? String(json.error) : `http_${res.status}`);
        return;
      }
      setPasswordTarget(null);
      setNewPassword("");
      setPasswordError(null);
    } catch {
      setPasswordError("network_error");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Пользователи</h1>
              <p className="mt-1 text-sm text-zinc-500">Создание и управление пользователями</p>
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

          <div className="mt-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-zinc-900">Список</h2>
            <button
              type="button"
              onClick={() => load(q)}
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
              {rows.map((u) => (
                <div key={u.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">{u.fullName}</div>
                      <div className="mt-1 text-xs text-zinc-500">
                        {u.login} | {u.role} | {u.positionName ?? "Без должности"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                      >
                        Редактировать
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordTarget(u);
                          setNewPassword("");
                          setPasswordError(null);
                        }}
                        className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                      >
                        Сменить пароль
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(u);
                          setDeleteError(null);
                        }}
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
                    {editing ? "Редактировать пользователя" : "Создать пользователя"}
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

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-zinc-700">Логин</label>
                  <input
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    placeholder="login"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Пароль {editing ? "(опционально)" : ""}</label>
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    placeholder={editing ? "не менять" : "пароль"}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Фамилия</label>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Имя</label>
                  <input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Отчество</label>
                  <input
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-zinc-700">Роль</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                  >
                    <option value="employee">employee</option>
                    <option value="director">director</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-zinc-700">Должность</label>
                  <select
                    value={positionId}
                    onChange={(e) => setPositionId(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
                  >
                    <option value="">Без должности</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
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

        {deleteTarget ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Удалить пользователя</div>
                  <div className="mt-1 text-sm text-zinc-500">{deleteTarget.fullName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              {deleteError ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {deleteError}
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={submitDelete}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Удаляю..." : "Удалить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {passwordTarget ? (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
            <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-semibold text-zinc-900">Сменить пароль</div>
                  <div className="mt-1 text-sm text-zinc-500">{passwordTarget.fullName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordTarget(null);
                    setNewPassword("");
                    setPasswordError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:bg-zinc-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="mt-4">
                <label className="text-sm font-medium text-zinc-700">
                  Новый пароль
                  <input
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    type="password"
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                    placeholder="минимум 6 символов"
                    minLength={6}
                    required
                  />
                </label>
              </div>

              {passwordError ? (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {passwordError}
                </div>
              ) : null}

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordTarget(null);
                    setNewPassword("");
                    setPasswordError(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={passwordSaving}
                  onClick={submitPasswordChange}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {passwordSaving ? "Сохраняем..." : "Сохранить"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
