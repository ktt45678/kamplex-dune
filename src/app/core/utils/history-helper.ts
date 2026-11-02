export function isHistoryYearGroup(groupByDate: string): boolean {
  return !groupByDate.includes('-');
}
