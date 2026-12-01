/** 1-based year of a program that started in `startMonth` (0-based) of `startYear`. */
export function getAcademicYear(startYear = 2025, startMonth = 8): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const diff = month >= startMonth ? year - startYear : year - startYear - 1;
  return diff + 1;
}

export function ordinal(n: number): string {
  const words = [
    "zeroth",
    "first",
    "second",
    "third",
    "fourth",
    "fifth",
    "sixth",
    "seventh",
    "eighth",
    "ninth",
    "tenth",
  ];
  return words[n] ?? `${n}th`;
}
