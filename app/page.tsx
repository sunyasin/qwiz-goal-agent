"use client";

import { useState, useEffect } from "react";
import { hasCompletedInterviews } from "./interview/actions";

type AuthMode = "login" | "register" | "menu";

export default function Home() {
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [interviews, setInterviews] = useState<{ id: string; name: string }[]>([]);
  const [selectedInterviewId, setSelectedInterviewId] = useState("");
  const [hasCompleted, setHasCompleted] = useState(false);
  const [loadingGoals, setLoadingGoals] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("supabase_access_token");
    const uuid = localStorage.getItem("client_uuid");
    if (token && uuid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAuthMode("menu");
    }
  }, []);

  useEffect(() => {
    fetch("/api/interview/list")
      .then((r) => r.json())
      .then((data) => {
        if (data.interviews && data.interviews.length > 0) {
          setInterviews(data.interviews);
          setSelectedInterviewId(data.interviews[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (authMode === "menu") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadingGoals(true);
      (async () => {
        try {
          const clientUuid = localStorage.getItem("client_uuid") || "";
          const completed = await hasCompletedInterviews(clientUuid);
          setHasCompleted(completed);
        } catch (err) {
          console.error("Failed to load data:", err);
        } finally {
          setLoadingGoals(false);
        }
      })();
    }
  }, [authMode]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    if (!email.trim() || !password.trim()) {
      setAuthError("Введи email и пароль");
      return;
    }

    setAuthLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Не удалось войти");
      }

      const data = await res.json();

      localStorage.setItem("supabase_access_token", data.access_token);
      localStorage.setItem("client_uuid", data.client_uuid);
      if (data.display_name) {
        localStorage.setItem("display_name", data.display_name);
      }

      setAuthMode("menu");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Ошибка соединения");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    if (!email.trim() || !password.trim() || !confirmPassword.trim()) {
      setAuthError("Заполни все поля");
      return;
    }

    if (password !== confirmPassword) {
      setAuthError("Пароли не совпадают");
      return;
    }

    if (password.length < 6) {
      setAuthError("Пароль должен быть не менее 6 символов");
      return;
    }

    setAuthLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          display_name: name.trim() || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Не удалось зарегистрироваться");
      }

      const data = await res.json();

      localStorage.setItem("supabase_access_token", data.access_token);
      localStorage.setItem("client_uuid", data.client_uuid);
      if (data.display_name) {
        localStorage.setItem("display_name", data.display_name);
      }

      setAuthMode("menu");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Ошибка соединения");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("supabase_access_token");
    localStorage.removeItem("client_uuid");
    localStorage.removeItem("display_name");
    setAuthMode("login");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setName("");
    setAuthError(null);
  }

  function handleStartInterview() {
    if (!selectedInterviewId) {
      setAuthError("Выбери интервью");
      return;
    }
    localStorage.setItem("selected_interview_id", selectedInterviewId);
    window.location.href = "/interview";
  }

  if (authMode === "menu") {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <main className="flex flex-1 w-full max-w-md flex-col items-center justify-center py-16 px-6 bg-white dark:bg-black">
          <div className="w-full space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
                Расскажи, что привело тебя сюда сегодня
              </h1>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Выбери, что ближе, или опиши своими словами
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => (window.location.href = "/last-session")}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-4 text-left text-sm font-medium text-black transition-colors hover:border-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
              >
                <span className="block text-base font-semibold">Моя последняя сессия</span>
                <span className="block mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Продолжить разговор, подвести промежуточные итоги
                </span>
              </button>

              <button
                onClick={() => (window.location.href = "/goals")}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-4 text-left text-sm font-medium text-black transition-colors hover:border-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
              >
                <span className="block text-base font-semibold">Хочу поработать с одной из моих целей</span>
                <span className="block mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Посмотреть список целей, добавить новую или обсудить прогресс
                </span>
              </button>

              <button
                onClick={() => (window.location.href = "/results")}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-4 text-left text-sm font-medium text-black transition-colors hover:border-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
              >
                <span className="block text-base font-semibold">Ищу новые идеи</span>
                <span className="block mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Какое дело/проект могли бы стать моим настоящим призванием
                </span>
              </button>

              <button
                onClick={() => (window.location.href = "/problem")}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-4 text-left text-sm font-medium text-black transition-colors hover:border-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
              >
                <span className="block text-base font-semibold">У меня есть конкретная проблема</span>
                <span className="block mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  В жизни или в текущем проекте, хочу разобраться и найти решение
                </span>
              </button>

              <button
                onClick={() => (window.location.href = "/domain-screening")}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-4 text-left text-sm font-medium text-black transition-colors hover:border-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
              >
                <span className="block text-base font-semibold">Хочу проверить и наладить области жизни</span>
                <span className="block mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Отношения, деньги, здоровье, самореализация и т.д.
                </span>
              </button>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="interview-select-menu"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Выбери интервью
                    </label>
                    <select
                      id="interview-select-menu"
                      value={selectedInterviewId}
                      onChange={(e) => setSelectedInterviewId(e.target.value)}
                      className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                    >
                      {interviews.map((interview) => (
                        <option key={interview.id} value={interview.id}>
                          {interview.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={handleStartInterview}
                    className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  >
                    Начать интервью
                  </button>

                  {hasCompleted && (
                    <button
                      onClick={() => (window.location.href = "/results")}
                      className="w-full rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:border-black disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
                    >
                      Посмотреть ответы
                    </button>
                  )}

                  {loadingGoals && (
                    <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">Проверяю прогресс...</p>
                  )}
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:border-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-red-400 dark:hover:border-red-400"
              >
                Выйти из аккаунта
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-md flex-col items-center justify-center py-16 px-6 bg-white dark:bg-black">
        <div className="w-full space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
              {authMode === "login" ? "Вход в аккаунт" : "Регистрация"}
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {authMode === "login"
                ? "Введи данные, чтобы войти"
                : "Создай аккаунт, чтобы сохранять прогресс"}
            </p>
          </div>

          <form onSubmit={authMode === "login" ? handleLogin : handleRegister} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                placeholder="you@example.com"
                autoFocus
                disabled={authLoading}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Пароль
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                placeholder="••••••••"
                disabled={authLoading}
              />
            </div>

            {authMode === "register" && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Повтори пароль
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                  placeholder="••••••••"
                  disabled={authLoading}
                />
              </div>
            )}

            {authMode === "register" && (
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Как к тебе обращаться? (необязательно)
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                  placeholder="Например, Алексей"
                  disabled={authLoading}
                />
              </div>
            )}

            {authError && (
              <p className="text-sm text-red-600 dark:text-red-400">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {authLoading
                ? authMode === "login"
                  ? "Вхожу..."
                  : "Регистрирую..."
                : authMode === "login"
                  ? "Войти"
                  : "Зарегистрироваться"}
            </button>
          </form>

          <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
            {authMode === "login" ? (
              <>
                Нет аккаунта?{" "}
                <button
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError(null);
                  }}
                  className="text-black underline hover:no-underline dark:text-white"
                >
                  Зарегистрироваться
                </button>
              </>
            ) : (
              <>
                Уже есть аккаунт?{" "}
                <button
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                  }}
                  className="text-black underline hover:no-underline dark:text-white"
                >
                  Войти
                </button>
              </>
            )}
          </p>

          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            Твой прогресс привязан к аккаунту. Введи email, чтобы не потерять данные.
          </p>
        </div>
      </main>
    </div>
  );
}
