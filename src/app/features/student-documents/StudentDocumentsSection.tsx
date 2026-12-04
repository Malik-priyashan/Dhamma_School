"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import type { StudentDTO } from "../studentform/types/types";
import {
  DOCUMENT_FILE_ACCEPT,
  MAX_DOCUMENT_FILE_SIZE,
  DocumentRequestError,
  uploadStudentDocument,
  type DocumentErrorKey,
} from "./documentsApi";
import { StudentDocumentList } from "./StudentDocumentList";

const inputClass = "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-xs transition hover:border-slate-300 focus:border-sky-600 focus:outline-2 focus:outline-offset-2 focus:outline-sky-600 disabled:bg-slate-50";
const labelClass = "mb-2 block text-sm font-semibold text-slate-900";

export function StudentDocumentsSection({ students, status }: {
  students: StudentDTO[];
  status: "loading" | "ready" | "error";
}) {
  const t = useTranslations("student_documents");
  const [selectedId, setSelectedId] = useState("");
  const [uploadCount, setUploadCount] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<"success" | "invalid_title" | DocumentErrorKey | null>(null);

  const linkedStudents = students.filter((student) => student.id);
  const selectedStudent = linkedStudents.length === 1 ? linkedStudents[0] : linkedStudents.find((student) => student.id === selectedId);
  const studentId = selectedStudent?.id;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentId || uploading) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const file = data.get("file");
    if (!title) {
      setFeedback("invalid_title");
      return;
    }
    if (!(file instanceof File) || !file.size) {
      setFeedback("invalid_file");
      return;
    }
    if (file.size > MAX_DOCUMENT_FILE_SIZE) {
      setFeedback("file_too_large");
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      await uploadStudentDocument(studentId, title, file);
      form.reset();
      setUploadCount((count) => count + 1);
      setFeedback("success");
    } catch (error) {
      setFeedback(error instanceof DocumentRequestError ? error.key : "upload_error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section id="documents" aria-labelledby="documents-heading" className="scroll-mt-36 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-[0_12px_40px_rgba(15,23,42,0.07)]">
      <div className="bg-linear-to-br from-slate-950 via-sky-950 to-teal-900 px-5 py-6 sm:px-8 sm:py-8">
        <h2 id="documents-heading" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{t("heading")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-sky-100">{t("description")}</p>
      </div>
      <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
        <div className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="text-base font-bold text-slate-950">{t("upload_document")}</h3>
          {status === "loading" && <p role="status" className="text-sm text-slate-600">{t("loading_students")}</p>}
          {status === "error" && <p role="alert" className="text-sm text-red-700">{t("students_error")}</p>}
          {status === "ready" && linkedStudents.length === 0 && <p className="text-sm text-slate-600">{t("no_students")}</p>}
          {linkedStudents.length > 1 && (
            <div>
              <label htmlFor="document-student" className={labelClass}>{t("student")}</label>
              <select
                id="document-student"
                value={selectedId}
                disabled={uploading}
                className={inputClass}
                onChange={(event) => {
                  setSelectedId(event.target.value);
                  setFeedback(null);
                }}
              >
                <option value="" disabled>{t("choose_student")}</option>
                {linkedStudents.map((student) => (
                  <option key={student.id} value={student.id}>{student.fullNameWithSurname || student.nameWithInitials}</option>
                ))}
              </select>
            </div>
          )}
          {linkedStudents.length === 1 && (
            <dl className="rounded-xl bg-slate-50 px-3.5 py-3">
              <dt className="text-xs font-medium text-slate-600">{t("student")}</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{selectedStudent?.fullNameWithSurname || selectedStudent?.nameWithInitials}</dd>
            </dl>
          )}
          {studentId && (
            <form key={studentId} onSubmit={submit} className="space-y-4" aria-busy={uploading}>
              <fieldset disabled={uploading} className="min-w-0 space-y-4">
                <div>
                  <label htmlFor="document-title" className={labelClass}>{t("title")}</label>
                  <input id="document-title" name="title" type="text" required maxLength={120} className={inputClass} />
                </div>
                <div className="rounded-xl border border-dashed border-sky-300 bg-sky-50/70 p-3.5">
                  <label htmlFor="document-file" className={labelClass}>{t("file")}</label>
                  <input
                    id="document-file"
                    name="file"
                    type="file"
                    accept={DOCUMENT_FILE_ACCEPT}
                    aria-describedby="document-file-types"
                    required
                    className="block w-full min-w-0 cursor-pointer rounded-lg text-sm text-slate-700 file:me-2.5 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed"
                  />
                  <p id="document-file-types" className="mt-2 text-xs leading-relaxed text-slate-600">{t("file_types")}</p>
                </div>
              </fieldset>
              <button type="submit" disabled={uploading} className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-800 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-wait disabled:opacity-70">
                {uploading && <span aria-hidden="true" className="size-4 rounded-full border-2 border-white/35 border-t-white motion-safe:animate-spin" />}
                {t(uploading ? "uploading" : "upload")}
              </button>
              {feedback === "success" && <p role="status" className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-900">{t(feedback)}</p>}
              {feedback && feedback !== "success" && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800">{t(feedback)}</p>}
            </form>
          )}
        </div>
        {studentId ? (
          <StudentDocumentList key={studentId} studentId={studentId} uploadCount={uploadCount} />
        ) : (
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h3 className="text-base font-bold text-slate-950">{t("uploaded")}</h3>
            {linkedStudents.length > 1 && <p className="mt-3 text-sm text-slate-600">{t("choose_to_view")}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
