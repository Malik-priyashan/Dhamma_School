export const STUDENT_GRADES = Array.from({ length: 11 }, (_, index) => String(index + 1));

export function isStudentGrade(grade: string | null | undefined): boolean {
  return STUDENT_GRADES.includes(grade ?? "");
}
