"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [regLastName, setRegLastName] = useState("");
  const [regFirstName, setRegFirstName] = useState("");
  const [regMiddleName, setRegMiddleName] = useState("");
  const [regRoleOption, setRegRoleOption] = useState("");
  const [positions, setPositions] = useState<Array<{ id: string; name: string }>>([]);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadRegistrationOptions() {
      try {
        const res = await fetch("/api/auth/registration-options", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!res.ok || cancelled) return;

        const nextPositions = (json?.positions ?? []) as Array<{ id: string; name: string }>;
        setPositions(nextPositions);
        setRegRoleOption((current) => current || (nextPositions[0]?.id ?? "director"));
      } catch {
        if (!cancelled) setRegRoleOption((current) => current || "director");
      }
    }

    loadRegistrationOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  function roleToHome(role: string | null) {
    if (role === "director") return "/director";
    if (role === "admin") return "/admin";
    if (role === "employee") return "/app";
    return "/";
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ login, password }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError("Неверный логин или пароль");
        return;
      }

      const role = (json && typeof json === "object" && "role" in json ? (json as any).role : null) as
        | string
        | null;
      const target = next && next !== "/" ? next : roleToHome(role);
      router.replace(target);
    } catch {
      setError("network_error");
    } finally {
      setLoading(false);
    }
  }

  async function onRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRegSuccess(null);
    const isDirector = regRoleOption === "director";
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          login,
          password,
          lastName: regLastName,
          firstName: regFirstName,
          middleName: regMiddleName || null,
          role: isDirector ? "director" : "employee",
          positionId: isDirector ? undefined : regRoleOption,
        }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        if (json?.error === "login_exists") setError("Логин уже занят");
        else if (json?.error === "request_exists") setError("Заявка с таким логином уже существует");
        else setError("Ошибка при регистрации");
        return;
      }

      setRegSuccess(json?.message || "Заявка отправлена. Ожидайте подтверждения от администратора.");
      setLogin("");
      setPassword("");
      setRegLastName("");
      setRegFirstName("");
      setRegMiddleName("");
    } catch {
      setError("network_error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <form
        onSubmit={isRegister ? onRegisterSubmit : onSubmit}
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
      >
        <h1 className="text-xl font-semibold text-zinc-900">{isRegister ? "Регистрация" : "Вход"}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {isRegister ? "Заполните форму для создания заявки на регистрацию." : "Введите логин и пароль."}
        </p>

        {isRegister && (
          <>
            <label className="mt-6 block text-sm font-medium text-zinc-700">
              Фамилия
              <input
                value={regLastName}
                onChange={(e) => setRegLastName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
                required
              />
            </label>

            <label className="mt-4 block text-sm font-medium text-zinc-700">
              Имя
              <input
                value={regFirstName}
                onChange={(e) => setRegFirstName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
                required
              />
            </label>

            <label className="mt-4 block text-sm font-medium text-zinc-700">
              Отчество
              <input
                value={regMiddleName}
                onChange={(e) => setRegMiddleName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
              />
            </label>

            <label className="mt-4 block text-sm font-medium text-zinc-700">
              Роль
              <select
                value={regRoleOption}
                onChange={(e) => setRegRoleOption(e.target.value)}
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
                required
              >
                {positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    Сотрудник — {position.name}
                  </option>
                ))}
                <option value="director">Директор</option>
              </select>
            </label>
          </>
        )}

        <label className={`${isRegister ? "mt-4" : "mt-6"} block text-sm font-medium text-zinc-700`}>
          Логин
          <input
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
            autoComplete={isRegister ? "username" : "username"}
            required
          />
        </label>

        <label className="mt-4 block text-sm font-medium text-zinc-700">
          Пароль
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 outline-none focus:border-zinc-400"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
          />
        </label>

        {error ? (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        ) : null}

        {regSuccess ? (
          <p className="mt-4 text-sm text-green-600">{regSuccess}</p>
        ) : null}

        <button
          disabled={loading}
          className="mt-6 w-full rounded-xl bg-[#ff4d4d] px-4 py-3 font-medium text-white disabled:opacity-60"
          type="submit"
        >
          {loading ? (isRegister ? "Отправляем…" : "Входим…") : (isRegister ? "Отправить заявку" : "Войти")}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsRegister(!isRegister);
            setError(null);
            setRegSuccess(null);
          }}
          className="mt-3 w-full text-sm text-zinc-500 hover:text-zinc-700"
        >
          {isRegister ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться"}
        </button>
      </form>
    </div>
  );
}
