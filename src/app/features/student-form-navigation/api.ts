import { fetchWithAuth } from '../auth/api/authApi';

export type StudentForm = 'prefectBoard' | 'announcing';
export type StudentFormNavigation = Record<StudentForm, boolean>;

const endpoint = '/api/proxy/student-form-navigation';

export async function fetchStudentFormNavigation(signal?: AbortSignal): Promise<StudentFormNavigation> {
  const response = await fetch(endpoint, { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Could not load student form button settings.');

  const settings = await response.json();
  if (typeof settings?.prefectBoard !== 'boolean' || typeof settings?.announcing !== 'boolean') {
    throw new Error('Could not read student form button settings.');
  }
  return settings;
}

export async function updateStudentFormNavigation(form: StudentForm, enabled: boolean) {
  const response = await fetchWithAuth(`${endpoint}/${form}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!response.ok) throw new Error('Could not save the student form button setting.');
}
