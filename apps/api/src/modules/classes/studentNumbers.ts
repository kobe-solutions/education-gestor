export interface StudentOrderInput {
  id: string
  name: string
}

export function sortStudentsAlphabetically<T extends StudentOrderInput>(
  students: readonly T[],
): T[] {
  return [...students].sort(
    (a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id),
  )
}

export function assignStudentNumbers<T extends StudentOrderInput>(
  students: readonly T[],
): Array<T & { studentNumber: number }> {
  return sortStudentsAlphabetically(students).map((student, index) => ({
    ...student,
    studentNumber: index + 1,
  }))
}
