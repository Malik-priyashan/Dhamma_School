"use client";

import React, { useCallback, useEffect, useState } from "react";
import { fetchWithAuth } from "../../../features/auth/api/authApi";

const paymentUrl = "/api/proxy/registration-payment";
const formatAmount = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });

type RegistrationFee = { id: string; amount: number; createdAt: string };

export default function RegistrationPaymentPage() {
  const [amount, setAmount] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [fees, setFees] = useState<RegistrationFee[] | null>(null);
  const [loadingFees, setLoadingFees] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const isBusy = loading || loadingFees || deleteId !== null;

  const loadFees = useCallback(async (signal?: AbortSignal) => {
    setLoadingFees(true);
    try {
      const res = await fetchWithAuth(`${paymentUrl}/history`, { cache: "no-store", signal });
      if (!res.ok) throw new Error("Failed to load registration fees.");
      const history: RegistrationFee[] = await res.json();
      if (!signal?.aborted) setFees(history);
    } catch {
      if (!signal?.aborted) setFees(null);
    } finally {
      if (!signal?.aborted) setLoadingFees(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadFees(controller.signal);
    return () => controller.abort();
  }, [loadFees]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isBusy) return;

    setLoading(true);
    setMessage("");
    setStatus("idle");
    setDeleteError("");
    
    try {
      const res = await fetchWithAuth(paymentUrl, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount: Number(amount) }),
      });

      if (res.ok) {
        setMessage("Payment amount successfully updated!");
        setStatus("success");
        setAmount("");
        await loadFees();
      } else {
        setMessage("Failed to update payment amount.");
        setStatus("error");
      }
    } catch {
      setMessage("An error occurred. Please try again.");
      setStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (fee: RegistrationFee) => {
    if (isBusy || !window.confirm(`Delete the registration fee of ${formatAmount.format(fee.amount)}?`)) return;

    setDeleteId(fee.id);
    setDeleteError("");
    setMessage("");
    try {
      const res = await fetchWithAuth(`${paymentUrl}/${encodeURIComponent(fee.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete the registration fee.");
      await loadFees();
    } catch {
      setDeleteError("Failed to delete the registration fee. Please try again.");
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <main className="admin-workspace min-h-screen bg-slate-50 flex-1 ml-0 md:ml-64 p-4 md:p-8 pt-20 md:pt-12">
      <div className="max-w-4xl mx-auto w-full">
        <div className="mb-6 flex items-center justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Registration Payment</h1>
          <p className="text-slate-500 mt-2 text-sm md:text-base">Configure the registration fee requirement for new student applications.</p>
        </div>
        <div className="hidden sm:block p-3 bg-blue-50 rounded-full text-blue-600">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <section className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8" aria-labelledby="fee-history-heading" aria-busy={loadingFees}>
        <h2 id="fee-history-heading" className="text-lg font-bold text-slate-900">Registration Fees</h2>
        {deleteError && <p role="alert" className="mt-3 text-sm text-red-700">{deleteError}</p>}
        {fees?.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {fees.map((fee, index) => (
              <li key={fee.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {formatAmount.format(fee.amount)}
                    {index === 0 && <span className="ml-2 text-xs font-medium text-blue-700">Current fee</span>}
                  </p>
                  <time className="text-sm text-slate-500" dateTime={fee.createdAt}>
                    {new Date(fee.createdAt).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDelete(fee)}
                  aria-label={`Delete registration fee of ${formatAmount.format(fee.amount)}`}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  {deleteId === fee.id ? "Deleting..." : "Delete"}
                </button>
              </li>
            ))}
          </ul>
        ) : loadingFees ? (
          <p role="status" className="mt-3 text-sm text-slate-500">Loading registration fees...</p>
        ) : fees ? (
          <p className="mt-3 text-sm text-slate-500">No registration fees have been added.</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <p role="alert" className="text-red-700">Failed to load registration fees.</p>
            <button type="button" disabled={isBusy} onClick={() => void loadFees()} className="font-semibold text-blue-700 hover:underline">Retry</button>
          </div>
        )}
      </section>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="p-6 md:p-8">
          <form onSubmit={handleSubmit} className="space-y-6 max-w-lg">
            <div className="space-y-2">
              <label htmlFor="amount" className="block text-sm font-semibold text-slate-700">
                Payment Amount (LKR)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-400 font-medium">Rs.</span>
                </div>
                <input
                  type="number"
                  id="amount"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  placeholder="0.00"
                  className="block w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
                  required
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isBusy || !amount}
                className="w-full sm:w-auto inline-flex justify-center items-center px-6 py-3 rounded-xl bg-blue-600 text-white font-medium text-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-blue-500/30"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Updating...
                  </>
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
            
            {message && (
              <div className={`mt-6 p-4 rounded-xl flex items-start space-x-3 ${status === "success" ? "bg-green-50 border border-green-100" : "bg-red-50 border border-red-100"}`}>
                <div className="flex-shrink-0 mt-0.5">
                  {status === "success" ? (
                    <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <p className={`text-sm ${status === "success" ? "text-green-800" : "text-red-800"}`}>
                  {message}
                </p>
              </div>
            )}
          </form>
        </div>
      </div>
      </div>
    </main>
  );
}
