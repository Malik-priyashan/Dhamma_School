import { fetchWithAuth } from "../auth/api/authApi";

export interface StudentDocument {
  id: string;
  title: string;
  mimeType: string;
  createdAt: string;
  fileVersion?: string;
}

const uploadsPath = (studentId: string) => `/api/proxy/student/${encodeURIComponent(studentId)}/uploads`;
const documentPath = (studentId: string, documentId: string) => `${uploadsPath(studentId)}/${encodeURIComponent(documentId)}`;
export const MAX_DOCUMENT_FILE_SIZE = 4 * 1024 * 1024;
export const DOCUMENT_FILE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.gif,application/pdf,image/jpeg,image/png,image/webp,image/gif";

type DocumentActionError = "load_error" | "upload_error" | "edit_error" | "delete_error";

export type DocumentErrorKey =
  | "endpoint_unavailable"
  | "storage_unavailable"
  | "student_unavailable"
  | "document_unavailable"
  | "file_too_large"
  | "invalid_file"
  | DocumentActionError;

export class DocumentRequestError extends Error {
  constructor(readonly key: DocumentErrorKey) {
    super(key);
  }
}

async function requireSuccess(response: Response, fallback: DocumentActionError) {
  if (response.ok) return;
  if (response.status === 503) {
    const body = await response.json().catch(() => null);
    throw new DocumentRequestError(body?.code === "DOCUMENT_ROUTE_UNAVAILABLE" ? "endpoint_unavailable" : "storage_unavailable");
  }
  if (response.status === 404) {
    throw new DocumentRequestError(
      fallback === "edit_error" || fallback === "delete_error" ? "document_unavailable" : "student_unavailable",
    );
  }
  if (response.status === 413) throw new DocumentRequestError("file_too_large");
  if (response.status === 422) throw new DocumentRequestError("invalid_file");
  throw new DocumentRequestError(fallback);
}

export function studentDocumentUrl(studentId: string, document: StudentDocument) {
  const url = `${documentPath(studentId, document.id)}/file`;
  return document.fileVersion ? `${url}?v=${encodeURIComponent(document.fileVersion)}` : url;
}

export async function fetchStudentDocuments(studentId: string, signal: AbortSignal): Promise<StudentDocument[]> {
  const response = await fetchWithAuth(uploadsPath(studentId), { cache: "no-store", signal });
  await requireSuccess(response, "load_error");
  return response.json();
}

function documentFormData(title: string, file?: File) {
  const body = new FormData();
  body.set("title", title);
  if (file) body.set("file", file);
  return body;
}

export async function uploadStudentDocument(studentId: string, title: string, file: File) {
  const response = await fetchWithAuth(uploadsPath(studentId), {
    method: "POST",
    body: documentFormData(title, file),
  });
  await requireSuccess(response, "upload_error");
}

export async function updateStudentDocument(studentId: string, documentId: string, title: string, file?: File): Promise<StudentDocument> {
  const response = await fetchWithAuth(documentPath(studentId, documentId), {
    method: "PATCH",
    body: documentFormData(title, file),
  });
  await requireSuccess(response, "edit_error");
  return response.json();
}

export async function deleteStudentDocument(studentId: string, documentId: string) {
  const response = await fetchWithAuth(documentPath(studentId, documentId), { method: "DELETE" });
  await requireSuccess(response, "delete_error");
}
