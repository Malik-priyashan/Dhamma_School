"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import {
  DOCUMENT_FILE_ACCEPT,
  MAX_DOCUMENT_FILE_SIZE,
  DocumentRequestError,
  deleteStudentDocument,
  studentDocumentUrl,
  updateStudentDocument,
  type DocumentErrorKey,
  type StudentDocument,
} from "./documentsApi";

const buttonClass = "cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60";

export function StudentDocumentCard({ studentId, document, onChange }: {
  studentId: string;
  document: StudentDocument;
  onChange: (documentId: string, updated?: StudentDocument) => void;
}) {
  const t = useTranslations("student_documents");
  const format = useFormatter();
  const id = useId();
  const [action, setAction] = useState<"edit" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DocumentErrorKey | "invalid_title" | null>(null);
  const url = studentDocumentUrl(studentId, document);
  const isPdf = document.mimeType === "application/pdf";

  function cancel() {
    setAction(null);
    setError(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const title = String(values.get("title") ?? "").trim();
    const candidate = values.get("file");
    const replacement = candidate instanceof File && candidate.name ? candidate : undefined;
    if (!title) {
      setError("invalid_title");
      return;
    }
    if (replacement && (replacement.size === 0 || replacement.size > MAX_DOCUMENT_FILE_SIZE)) {
      setError(replacement.size === 0 ? "invalid_file" : "file_too_large");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const updated = await updateStudentDocument(studentId, document.id, title, replacement);
      onChange(document.id, updated);
      setAction(null);
    } catch (error) {
      setError(error instanceof DocumentRequestError ? error.key : "edit_error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteStudentDocument(studentId, document.id);
      onChange(document.id);
    } catch (error) {
      setError(error instanceof DocumentRequestError ? error.key : "delete_error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      {!isPdf && (
        <Image unoptimized src={url} alt={document.title} width={480} height={192} referrerPolicy="no-referrer"
          className="h-40 w-full border-b border-slate-200 bg-white object-contain" />
      )}
      <div className="space-y-3 p-3.5">
        <div className="flex gap-3">
          {isPdf && <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-[10px] font-bold text-rose-900">PDF</span>}
          <div className="min-w-0">
            <p id={`${id}-title`} className="wrap-break-word text-sm font-semibold text-slate-950">{document.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <time dateTime={document.createdAt} className="text-slate-600">
                {format.dateTime(new Date(document.createdAt), { dateStyle: "medium", timeZone: "Asia/Colombo" })}
              </time>
              <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-sky-900 underline underline-offset-2 hover:text-sky-700">
                {isPdf ? t("open_pdf") : t("open_image")}
              </a>
            </div>
          </div>
        </div>
        {!action && (
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-describedby={`${id}-title`} onClick={() => setAction("edit")}
              className={`${buttonClass} border-slate-300 bg-white text-slate-800 hover:border-sky-500 hover:text-sky-900`}>
              {t("edit_document")}
            </button>
            <button type="button" aria-describedby={`${id}-title`} onClick={() => setAction("delete")}
              className={`${buttonClass} border-rose-200 bg-white text-rose-800 hover:border-rose-400 hover:bg-rose-50`}>
              {t("delete_document")}
            </button>
          </div>
        )}
        {action === "edit" && (
          <form onSubmit={save} aria-labelledby={`${id}-title`} aria-busy={busy} className="space-y-3 border-t border-slate-200 pt-3">
            <fieldset disabled={busy} className="min-w-0 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-800">
                {t("title")}
                <input name="title" defaultValue={document.title} required maxLength={120}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal text-slate-950 focus:outline-2 focus:outline-sky-600" />
              </label>
              <label className="block text-xs font-semibold text-slate-800">
                {t("replacement_file")}
                <input name="file" type="file" accept={DOCUMENT_FILE_ACCEPT} aria-describedby={`${id}-types`}
                  className="mt-1.5 block w-full cursor-pointer text-xs font-normal text-slate-700 file:me-2 file:cursor-pointer file:rounded-lg file:border-0 file:bg-sky-100 file:px-2.5 file:py-2 file:font-semibold file:text-sky-900" />
              </label>
              <p id={`${id}-types`} className="text-xs text-slate-600">{t("file_types")}</p>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={`${buttonClass} border-sky-800 bg-sky-800 text-white hover:bg-sky-950`}>
                {t(busy ? "saving_changes" : "save_changes")}
              </button>
              <button type="button" disabled={busy} onClick={cancel} className={`${buttonClass} border-slate-300 bg-white text-slate-800 hover:bg-slate-100`}>
                {t("cancel_changes")}
              </button>
            </div>
          </form>
        )}
        {action === "delete" && (
          <div role="group" aria-labelledby={`${id}-confirmation`} aria-busy={busy} className="rounded-lg border border-rose-200 bg-rose-50 p-3">
            <p id={`${id}-confirmation`} className="text-sm font-semibold text-rose-950">{t("delete_confirmation")}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={cancel} className={`${buttonClass} border-rose-200 bg-white text-rose-950 hover:border-rose-400`}>
                {t("cancel_changes")}
              </button>
              <button type="button" disabled={busy} onClick={remove} className={`${buttonClass} border-rose-800 bg-rose-800 text-white hover:bg-rose-950`}>
                {t(busy ? "deleting_document" : "delete_document")}
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900">{t(error)}</p>}
      </div>
    </li>
  );
}
