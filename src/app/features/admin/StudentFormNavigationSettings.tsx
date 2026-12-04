'use client';

import { useEffect, useState } from 'react';
import {
  fetchStudentFormNavigation,
  updateStudentFormNavigation,
  type StudentForm,
  type StudentFormNavigation,
} from '../student-form-navigation/api';

const switches = [
  { form: 'prefectBoard', label: 'Prefect Board' },
  { form: 'announcing', label: 'Announcing' },
] as const;

export default function StudentFormNavigationSettings() {
  const [settings, setSettings] = useState<StudentFormNavigation | null>(null);
  const [savingForm, setSavingForm] = useState<StudentForm | null>(null);
  const [error, setError] = useState<'loadError' | 'saveError' | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchStudentFormNavigation(controller.signal)
      .then(settings => {
        if (!controller.signal.aborted) setSettings(settings);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('loadError');
      });
    return () => controller.abort();
  }, [loadAttempt]);

  async function toggle(form: StudentForm) {
    if (!settings || savingForm) return;
    const enabled = !settings[form];
    setSavingForm(form);
    setError(null);
    try {
      await updateStudentFormNavigation(form, enabled);
      setSettings({ ...settings, [form]: enabled });
    } catch {
      setError('saveError');
    } finally {
      setSavingForm(null);
    }
  }

  return (
    <section aria-labelledby="student-form-navigation-title" className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <h2 id="student-form-navigation-title" className="text-lg font-bold text-slate-900">
        Student Navigation Buttons
      </h2>
      {settings ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {switches.map(({ form, label }) => (
            <label key={form} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">
              {label}
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="text-xs text-slate-500">
                  {savingForm === form ? 'Saving…' : settings[form] ? 'Enabled' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={settings[form]}
                  disabled={savingForm !== null}
                  aria-busy={savingForm === form}
                  onChange={() => void toggle(form)}
                  className="peer sr-only"
                />
                <span aria-hidden="true" className="relative h-6 w-11 shrink-0 cursor-pointer rounded-full bg-slate-400 transition-colors after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-blue-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 peer-disabled:cursor-wait peer-disabled:opacity-60" />
              </span>
            </label>
          ))}
        </div>
      ) : !error && (
        <p role="status" className="mt-3 text-sm text-slate-500">Loading button settings…</p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error === 'loadError' ? 'Could not load button settings.' : 'Could not save the change. Try again.'}
        </p>
      )}
      {error === 'loadError' && (
        <button type="button" onClick={() => { setError(null); setLoadAttempt(attempt => attempt + 1); }} className="mt-2 rounded-md px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500">
          Retry
        </button>
      )}
    </section>
  );
}
