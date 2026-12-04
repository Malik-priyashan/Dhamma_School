"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { StudentDocumentCard } from "./StudentDocumentCard";
import { DocumentRequestError, fetchStudentDocuments, type DocumentErrorKey, type StudentDocument } from "./documentsApi";

export function StudentDocumentList({ studentId, uploadCount = 0 }: { studentId: string; uploadCount?: number }) {
  const t = useTranslations("student_documents");
  const headingId = useId();
  const [retryCount, setRetryCount] = useState(0);
  const [notice, setNotice] = useState<"document_updated" | "document_deleted" | null>(null);
  const [result, setResult] = useState<{
    uploadCount: number;
    retryCount: number;
  } & ({ documents: StudentDocument[] } | { error: DocumentErrorKey }) | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchStudentDocuments(studentId, controller.signal)
      .then((documents) => {
        if (!controller.signal.aborted) setResult({ uploadCount, retryCount, documents });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ uploadCount, retryCount, error: error instanceof DocumentRequestError ? error.key : "load_error" });
        }
      });
    return () => controller.abort();
  }, [studentId, uploadCount, retryCount]);

  const currentResult = result?.uploadCount === uploadCount && result.retryCount === retryCount ? result : null;
  const documents = result && "documents" in result ? result.documents : null;

  function handleChange(documentId: string, updated?: StudentDocument) {
    setResult((previous) => {
      if (!previous || !("documents" in previous)) return previous;
      const documents = updated
        ? previous.documents.map((item) => item.id === documentId ? updated : item)
        : previous.documents.filter((item) => item.id !== documentId);
      return { ...previous, documents };
    });
    setNotice(updated ? "document_updated" : "document_deleted");
    setRetryCount((count) => count + 1);
  }

  return (
    <section aria-labelledby={headingId} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <h3 id={headingId} className="mb-4 text-base font-bold text-slate-950">{t("uploaded")}</h3>
      {notice && <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900">{t(notice)}</p>}
      {currentResult === null && !documents && <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{t("loading")}</p>}
      {currentResult && "error" in currentResult && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-red-50 px-3.5 py-3">
          <p role="alert" className="text-sm leading-relaxed text-red-800">{t(currentResult.error)}</p>
          <button type="button" className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-900 transition hover:border-red-400" onClick={() => setRetryCount((count) => count + 1)}>
            {t("retry")}
          </button>
        </div>
      )}
      {documents?.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm leading-relaxed text-slate-600">{t("empty")}</p>
      )}
      {documents && documents.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
          {documents.map((document) => (
            <StudentDocumentCard
              key={document.id}
              studentId={studentId}
              document={document}
              onChange={handleChange}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
