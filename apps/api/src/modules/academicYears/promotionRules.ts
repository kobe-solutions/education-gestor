export type PromotionDestinationClass = {
  id: string
  name: string
  serieId: string | null
  shift: string
  maxStudents: number
}

export function findPromotionDestination(
  destinationClasses: PromotionDestinationClass[],
  seatCounts: ReadonlyMap<string, number>,
  nextSerieId: string,
  sourceShift: string,
) {
  return destinationClasses
    .filter((schoolClass) => schoolClass.serieId === nextSerieId && schoolClass.shift === sourceShift)
    .sort((left, right) =>
      (seatCounts.get(left.id) ?? 0) - (seatCounts.get(right.id) ?? 0) ||
      left.name.localeCompare(right.name),
    )
    .find((schoolClass) => (seatCounts.get(schoolClass.id) ?? 0) < schoolClass.maxStudents)
}
