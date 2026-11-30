export type SeasonName = 'winter' | 'spring' | 'summer' | 'fall';

export const SEASON_NAMES: SeasonName[] = ['winter', 'spring', 'summer', 'fall'];

export interface Season {
  year: number;
  index: number; // 0 is Winter
}

export function seasonOf(date: Date): Season {
  return { year: date.getFullYear(), index: Math.floor(date.getMonth() / 3) };
}

export function addSeasons(season: Season, count: number): Season {
  const total = season.year * 4 + season.index + count;
  return { year: Math.floor(total / 4), index: ((total % 4) + 4) % 4 };
}

export function seasonStart(season: Season): Date {
  return new Date(season.year, season.index * 3, 1);
}

export function seasonEnd(season: Season): Date {
  return new Date(season.year, season.index * 3 + 3, 1);
}

export function seasonName(season: Season): SeasonName {
  return SEASON_NAMES[season.index];
}
