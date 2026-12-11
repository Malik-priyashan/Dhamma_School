"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { StepProps } from "../types/types";
import { useTranslations } from "next-intl";
import { getLatestRegistrationPaymentAmount } from "../api/studentRequestApi";

export default function Step4({ data, onChange, onReadRules }: StepProps & { onReadRules: () => void }) {
  const t = useTranslations();
  const [loadingAmt, setLoadingAmt] = useState(true);
  const saveFee = useEffectEvent((amount: number, id?: string) => {
    onChange('registrationPayment', amount);
    onChange('registrationPaymentId', id);
  });

  useEffect(() => {
    let active = true;
    const fetchAmount = async () => {
      try {
        const res = await getLatestRegistrationPaymentAmount();
        if (active && res != null) {
          // Handle different possible response formats: { amount: 1000 } or { fee: 1000 } or { registrationPayment: 1000 }
          const arr = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : (res && Array.isArray(res.content) ? res.content : null));
          
          let extractedAmount = null;
          let paymentId: string | undefined;
          
          if (arr && arr.length > 0) {
            // Sort by createdAt descending to get the latest
            const sortedArr = [...arr].sort((a, b) => {
              if (a.createdAt && b.createdAt) {
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
              }
              if (a.id && b.id) {
                 return Number(b.id) - Number(a.id);
              }
              return 0; // fallback if no date
            });
            const latest = sortedArr[0];
            extractedAmount = Number(latest.amount ?? latest.registrationPayment ?? latest.payment ?? latest.fee ?? NaN);
            paymentId = typeof latest.id === 'string' ? latest.id : undefined;
          } else if (res && !Array.isArray(res) && typeof res === 'object') {
            extractedAmount = Number(res.amount ?? res.registrationPayment ?? res.payment ?? res.fee ?? NaN);
            paymentId = typeof res.id === 'string' ? res.id : undefined;
          } else if (typeof res === 'number' || (typeof res === 'string' && !isNaN(Number(res)) && res !== '')) {
            extractedAmount = Number(res);
          }

          if (extractedAmount !== null && Number.isFinite(extractedAmount)) {
            saveFee(extractedAmount, paymentId);
          }
        }
      } catch (err) {
        console.error("Failed to fetch payment amount", err);
      } finally {
        if (active) setLoadingAmt(false);
      }
    };
    fetchAmount();
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-black">{t('form.registrationPayment')}</span>
        <input 
          type="number" 
          value={data.registrationPayment ?? ''} 
          readOnly
          className={`mt-1 block w-full rounded-lg border border-black px-3 py-3 shadow-sm text-black ${loadingAmt ? 'bg-slate-100 animate-pulse' : 'bg-slate-100 cursor-not-allowed'}`} 
        />
        {loadingAmt && <p className="text-xs text-slate-500 mt-1">{t('form.loadingFee')}</p>}
      </label>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm sm:p-6">
        <h3 className="text-lg font-semibold text-emerald-950">
          {t('form.registrationDeclarationTitle')}
        </h3>
        <p className="mt-3 text-base leading-8 text-slate-800">
          {t('form.registrationDeclarationBeforeName')}
          <span className="inline-block min-w-40 max-w-full break-words border-b-2 border-dotted border-emerald-700 px-1 text-center font-semibold text-emerald-950">
            {data.nameWithInitials?.trim() || '........................'}
          </span>
          {t('form.registrationDeclarationText')}
        </p>
      </section>

      <button
        type="button"
        onClick={onReadRules}
        className="inline-flex rounded-lg text-sm font-semibold text-sky-700 underline underline-offset-4 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600"
      >
        {t('form.readRules')}
      </button>

      <label className="flex items-center gap-2">
        <input type="checkbox" checked={!!data.agreeToTerms} onChange={(e) => onChange('agreeToTerms', e.target.checked)} className="w-4 h-4 border-black" />
        <span className="text-sm text-black">{t('form.agreeToTerms')}</span>
      </label>
    </div>
  );
}
