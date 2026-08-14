"use client";

import { useState, useEffect } from "react";
import { saveSelectedIdeasAsGoals } from "../interview/actions";
import type { Idea, InterviewAnalysisRow, GoalRow } from "@/lib/types";

export default function ResultsPage() {
  const [interviews, setInterviews] = useState<{ id: string; name: string }[]>([]);
  const [selectedInterviewId, setSelectedInterviewId] = useState("");
  const [results, setResults] = useState<InterviewAnalysisRow[]>([]);
  const [selectedIdeaIndices, setSelectedIdeaIndices] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [sabotageAnalysis, setSabotageAnalysis] = useState<string | null>(null);
  const [sabotageLoading, setSabotageLoading] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [showBookingPopup, setShowBookingPopup] = useState(false);
  const [bookingContactInfo, setBookingContactInfo] = useState("");
  const [selectedContactMethod, setSelectedContactMethod] = useState<string | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  useEffect(() => {
    const clientUuid = localStorage.getItem("client_uuid");
    if (!clientUuid) {
      window.location.href = "/";
      return;
    }

    (async () => {
      try {
        const [interviewsRes, goalsRes] = await Promise.all([
          fetch("/api/interview/list"),
          fetch(`/api/goals/list?client_uuid=${clientUuid}`),
        ]);

        const interviewsData = await interviewsRes.json();
        if (interviewsData.interviews && interviewsData.interviews.length > 0) {
          setInterviews(interviewsData.interviews);
          setSelectedInterviewId(interviewsData.interviews[0].id);
        }

        const goalsData = await goalsRes.json();
        if (goalsData.goals && goalsData.goals.length > 0) {
          setGoals(goalsData.goals);
        }
      } catch (err) {
        console.error("Failed to load initial data:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedInterviewId) return;

    const clientUuid = localStorage.getItem("client_uuid");
    if (!clientUuid) return;

    (async () => {
      setLoading(true);
      try {
        const cached = localStorage.getItem("interview_analysis");
        if (cached) {
          try {
            const data = JSON.parse(cached);
            const ideas = Array.isArray(data.ideas) ? data.ideas : [];
            setResults([
              {
                id: data.analysisId || "local-cache",
                client_uuid: clientUuid,
                interview_session_id: "",
                source_file: null,
                raw_answers: {},
                ideas: ideas,
                model_used: null,
                answer_count: typeof data.answerCount === "number" ? data.answerCount : ideas.length,
                created_at: new Date().toISOString(),
                interview_id: selectedInterviewId,
                interview_name: interviews.find((i) => i.id === selectedInterviewId)?.name || null,
                session_status: "completed",
              } as InterviewAnalysisRow,
            ]);
            setSelectedIdeaIndices(new Set());
            setSaved(false);
            localStorage.removeItem("interview_analysis");
            setLoading(false);
            return;
          } catch (parseError) {
            console.error("Failed to parse cached analysis:", parseError);
          }
        }

        const res = await fetch(`/api/results?client_uuid=${clientUuid}&interview_id=${selectedInterviewId}`);
        const data = await res.json();
        setResults(data.results || []);
        setSelectedIdeaIndices(new Set());
        setSaved(false);
      } catch (err) {
        console.error("Failed to load results:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedInterviewId, interviews]);

  useEffect(() => {
    if (saved) {
      const clientUuid = localStorage.getItem("client_uuid");
      if (!clientUuid) return;

      fetch(`/api/goals/list?client_uuid=${clientUuid}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.goals) {
            setGoals(data.goals);
          }
        })
        .catch((err) => console.error("Failed to reload goals:", err));
    }
  }, [saved]);

  const currentResult = results[0] || null;
  const ideas: Idea[] = currentResult?.ideas || [];

  function toggleIdea(idx: number) {
    setSelectedIdeaIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  }

  async function handleSaveGoals() {
    if (!currentResult || selectedIdeaIndices.size === 0) return;

    const clientUuid = localStorage.getItem("client_uuid");
    if (!clientUuid) return;

    setSaving(true);
    try {
      const selectedIdeas = Array.from(selectedIdeaIndices)
        .map((idx) => ideas[idx])
        .filter(Boolean)
        .map((idea) => ({
          analysisId: currentResult.id,
          title: idea.title,
          description: idea.description,
          tags: idea.tags,
        }));

      await saveSelectedIdeasAsGoals(clientUuid, currentResult.id, selectedIdeas);
      setSaved(true);
    } catch (err) {
      console.error("Failed to save goals:", err);
    } finally {
      setSaving(false);
    }
  }

  function toggleGoalSelection(goalId: string) {
    setSelectedGoalId((prev) => (prev === goalId ? null : goalId));
    setSabotageAnalysis(null);
    setSelectionError(null);
  }

  async function handleSabotageAnalysis() {
    if (!selectedGoalId) {
      setSelectionError("Для анализа выберите одну цель");
      return;
    }

    const clientUuid = localStorage.getItem("client_uuid");
    if (!clientUuid) return;

    setSabotageLoading(true);
    setSelectionError(null);
    setSabotageAnalysis(null);

    try {
      const res = await fetch("/api/analysis/sabotage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_uuid: clientUuid, goal_id: selectedGoalId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ошибка анализа");
      }

      setSabotageAnalysis(data.analysis || "");
    } catch (err) {
      setSelectionError(err instanceof Error ? err.message : "Ошибка соединения");
    } finally {
      setSabotageLoading(false);
    }
  }

  function handleRetake() {
    localStorage.setItem("selected_interview_id", selectedInterviewId);
    window.location.href = "/interview";
  }

  function handleSelfTry() {
    setSabotageAnalysis(null);
    setSelectionError(null);
    setSelectedGoalId(null);
  }

  function openBookingPopup() {
    setShowBookingPopup(true);
    setBookingContactInfo("");
    setSelectedContactMethod(null);
    setBookingSuccess(false);
  }

  function closeBookingPopup() {
    setShowBookingPopup(false);
    setBookingContactInfo("");
    setSelectedContactMethod(null);
    setBookingSuccess(false);
  }

  async function handleBookingSubmit() {
    if (!bookingContactInfo.trim() || !selectedContactMethod) {
      setSelectionError("Укажите способ связи и контактные данные");
      return;
    }

    const clientUuid = localStorage.getItem("client_uuid");
    if (!clientUuid || !selectedGoalId) return;

    setBookingSubmitting(true);
    setSelectionError(null);

    try {
      const res = await fetch("/api/booking/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_uuid: clientUuid,
          domain: "sabotage_analysis",
          method_name: "diagnostic_session",
          contact_info: `${selectedContactMethod}: ${bookingContactInfo.trim()}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ошибка отправки заявки");
      }

      setBookingSuccess(true);
      setSabotageAnalysis(null);
      setSelectionError(null);
      setSelectedGoalId(null);
    } catch (err) {
      setSelectionError(err instanceof Error ? err.message : "Ошибка соединения");
    } finally {
      setBookingSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <main className="flex flex-1 w-full flex-col items-center justify-center py-16 px-6 bg-white dark:bg-black">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Загружаю...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full flex-1 flex-col">
        <div className="flex flex-1">
          <aside className="w-64 flex-shrink-0 border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-black">
            <div className="p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Интервью
              </h2>
            </div>
            <nav className="px-2 pb-4">
              {interviews.map((interview) => (
                <button
                  key={interview.id}
                  onClick={() => setSelectedInterviewId(interview.id)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                    selectedInterviewId === interview.id
                      ? "bg-zinc-100 text-black dark:bg-zinc-900 dark:text-zinc-50"
                      : "text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-900"
                  }`}
                >
                  {interview.name}
                </button>
              ))}
            </nav>
          </aside>

          <section className="flex flex-1 flex-col bg-white dark:bg-black">
            <div className="flex-1 overflow-y-auto p-6">
              {ideas.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Нет результатов. Пройдите интервью, чтобы получить анализ.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {ideas.map((idea, idx) => (
                    <div
                      key={idx}
                      onClick={() => toggleIdea(idx)}
                      className={`cursor-pointer rounded-xl border-2 p-5 transition-colors ${
                        selectedIdeaIndices.has(idx)
                          ? "border-black dark:border-white"
                          : "border-zinc-200 dark:border-zinc-800"
                      } bg-zinc-50 dark:bg-zinc-900`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selectedIdeaIndices.has(idx)}
                          onChange={() => toggleIdea(idx)}
                          className="mt-1 h-4 w-4 rounded border-zinc-300 text-black focus:ring-black dark:border-zinc-700 dark:bg-zinc-900"
                        />
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-black dark:text-zinc-50 mb-2">
                            {idx + 1}. {idea.title}
                          </div>
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                            {idea.description}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {idea.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex gap-3">
                {ideas.length > 0 && (
                  <button
                    onClick={handleSaveGoals}
                    disabled={saving || selectedIdeaIndices.size === 0 || saved}
                    className="flex-1 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  >
                    {saving
                      ? "Сохраняю..."
                      : saved
                        ? "Цели сохранены"
                        : `Добавить выбранное в TODO (${selectedIdeaIndices.size})`}
                  </button>
                )}
                {ideas.length > 0 ? (
                  <button
                    onClick={handleRetake}
                    className="flex-1 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:border-black disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
                  >
                    Пройти снова
                  </button>
                ) : (
                  <button
                    onClick={handleRetake}
                    className="flex-1 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  >
                    Пройти интервью
                  </button>
                )}
              </div>

              {goals.length > 0 && (
                <div className="mt-4">
                  <h3 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">Мои цели</h3>
                  <div className="space-y-2">
                    {goals.map((goal) => (
                      <div
                        key={goal.id}
                        onClick={() => toggleGoalSelection(goal.id)}
                        className={`cursor-pointer rounded-lg border-2 p-3 transition-colors ${
                          selectedGoalId === goal.id
                            ? "border-black dark:border-white"
                            : "border-zinc-200 dark:border-zinc-800"
                        } bg-zinc-50 dark:bg-zinc-900`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedGoalId === goal.id}
                            onChange={() => toggleGoalSelection(goal.id)}
                            className="h-4 w-4 rounded border-zinc-300 text-black focus:ring-black dark:border-zinc-700 dark:bg-zinc-900"
                          />
                          <span className="text-sm font-medium text-black dark:text-zinc-50">{goal.title}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3">
                    <button
                      onClick={handleSabotageAnalysis}
                      disabled={sabotageLoading}
                      className="w-full rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                    >
                      {sabotageLoading ? "Анализирую..." : "Анализ саботажа и психологической готовности"}
                    </button>
                  </div>
                </div>
              )}

              {selectionError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
                  {selectionError}
                </div>
              )}

              {sabotageAnalysis && (
                <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <h3 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">Результат анализа</h3>
                  <div className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                    {sabotageAnalysis.split("\n").map((line, idx) => {
                      if (line.startsWith("## ")) {
                        return (
                          <h4 key={idx} className="mt-3 mb-1 text-base font-semibold text-black dark:text-zinc-50">
                            {line.replace("## ", "")}
                          </h4>
                        );
                      }
                      if (line.startsWith("- ")) {
                        return (
                          <li key={idx} className="ml-4 list-disc">
                            {line.replace("- ", "")}
                          </li>
                        );
                      }
                      if (line.trim() === "") {
                        return <br key={idx} />;
                      }
                      return (
                        <p key={idx} className="mb-1">
                          {line}
                        </p>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {sabotageAnalysis && (
          <div className="border-t border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-black">
            <div className="mx-auto max-w-2xl">
              <div className="flex gap-3">
                <button
                  onClick={handleSelfTry}
                  className="flex-1 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:border-black disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
                >
                  Попробую сам
                </button>
                <button
                  onClick={openBookingPopup}
                  className="flex-1 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  Запись на диагностическую сессию
                </button>
              </div>
            </div>
          </div>
        )}

        {showBookingPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="mb-4 text-lg font-semibold text-black dark:text-zinc-50">
                Запись на диагностическую сессию
              </h3>

              <label className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Напишите удобный способ связи с Вами. Имя, Email, телефон, Никнейм или телефон в удобной соцсети
              </label>
              <input
                type="text"
                value={bookingContactInfo}
                onChange={(e) => setBookingContactInfo(e.target.value)}
                placeholder="Например: @username или +7..."
                className="mb-4 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-black shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-white"
                disabled={bookingSubmitting || bookingSuccess}
              />

              <div className="mb-4">
                <p className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">Выберите способ связи:</p>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: "telegram", label: "Telegram", svg: <TelegramIcon /> },
                    { id: "instagram", label: "Instagram", svg: <InstagramIcon /> },
                    { id: "email", label: "Email", svg: <EmailIcon /> },
                    { id: "phone", label: "Телефон", svg: <PhoneIcon /> },
                  ].map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setSelectedContactMethod(method.id)}
                      className={`flex flex-col items-center justify-center rounded-lg border-2 p-3 transition-colors ${
                        selectedContactMethod === method.id
                          ? "border-black dark:border-white bg-zinc-50 dark:bg-zinc-800"
                          : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                      }`}
                      disabled={bookingSubmitting || bookingSuccess}
                    >
                      <div className="mb-1 h-6 w-6 text-black dark:text-zinc-50">{method.svg}</div>
                      <span className="text-xs font-medium text-black dark:text-zinc-50">{method.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {selectionError && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
                  {selectionError}
                </div>
              )}

              {bookingSuccess && (
                <div className="mb-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-300">
                  Заявка отправлена! Мы свяжемся с вами в ближайшее время.
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={closeBookingPopup}
                  disabled={bookingSubmitting}
                  className="flex-1 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:border-black disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:border-white"
                >
                  Отмена
                </button>
                <button
                  onClick={handleBookingSubmit}
                  disabled={bookingSubmitting || bookingSuccess}
                  className="flex-1 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                >
                  {bookingSubmitting ? "Отправляю..." : bookingSuccess ? "Отправлено" : "Отправить заявку"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2L2 12.5l4 1.5L7 22l5.5-3 3 5.5L21 2z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M22 4L12 13 2 4" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z" />
    </svg>
  );
}
