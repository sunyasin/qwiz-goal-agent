"use client";

import { useState, useEffect } from "react";
import { hasCompletedInterviews } from "./interview/actions";

export default function Home() {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasClient, setHasClient] = useState(false);
  const [loadingGoals, setLoadingGoals] = useState(false);
  const [interviews, setInterviews] = useState<{ id: string; name: string }[]>([]);
  const [selectedInterviewId, setSelectedInterviewId] = useState("");
  const [hasCompleted, setHasCompleted] = useState(false);

  useEffect(() => {
    const uuid = localStorage.getItem("client_uuid");
    if (uuid) {
      setHasClient(true);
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
    if (hasClient) {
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
  }, [hasClient]);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Введи имя, чтобы начать");
      return;
    }

    if (!selectedInterviewId) {
      setError("Выбери интервью");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/client/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: name.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Не удалось создать профиль");
      }

      const data = await res.json();

      localStorage.setItem("client_uuid", data.client_uuid);
      if (data.display_name) {
        localStorage.setItem("display_name", data.display_name);
      }
      localStorage.setItem("selected_interview_id", selectedInterviewId);

      window.location.href = "/interview";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка соединения");
      setLoading(false);
    }
  }

  function handleStartExisting() {
    if (!selectedInterviewId) {
      setError("Выбери интервью");
      return;
    }

    localStorage.setItem("selected_interview_id", selectedInterviewId);
    window.location.href = "/interview";
  }

  if (hasClient) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <main className="flex flex-1 w-full max-w-md flex-col items-center justify-center py-16 px-6 bg-white dark:bg-black">
          <div className="w-full space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
                Добро пожаловать
              </h1>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Ты уже в системе. Что хочешь сделать дальше?
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="interview-select"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Выбери интервью
                </label>
                <select
                  id="interview-select"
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
                onClick={handleStartExisting}
                className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                Начать
              </button>

              {hasCompleted && (
                <button
                  onClick={() => (window.location.href = "/goals")}
                  className="w-full rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:border-black disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
                >
                  Посмотреть ответы
                </button>
              )}
            </div>

            {loadingGoals && (
              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">Проверяю прогресс...</p>
            )}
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
              Добро пожаловать
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Введи имя, чтобы начать
            </p>
          </div>

          <form onSubmit={handleStart} className="space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Как к тебе обращаться?
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                placeholder="Например, Алексей"
                autoFocus
                disabled={loading}
              />
            </div>

            <div>
              <label
                htmlFor="interview-select-new"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Выбери интервью
              </label>
              <select
                id="interview-select-new"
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

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              {loading ? "Создаю профиль..." : "Начать"}
            </button>
          </form>

          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            Твой прогресс привязан к этому браузеру. Введи email позже, чтобы не потерять данные.
          </p>
        </div>
      </main>
    </div>
  );
}
