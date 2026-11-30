import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ScheduleDatesService {
  private readonly dayMs = 86_400_000;
  // Titles further out than this show weeks, then months, instead of days
  private readonly daysLimit = 14;
  private readonly weeksLimit = 60;

  startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  daysBetween(from: Date, to: Date): number {
    return Math.round((to.getTime() - from.getTime()) / this.dayMs);
  }

  dayKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  countdown(days: number): { key: string; params: Record<string, number> } {
    if (days < this.daysLimit) return { key: 'home.soon.inDays', params: { days } };
    if (days < this.weeksLimit) return { key: 'home.soon.inWeeks', params: { weeks: Math.round(days / 7) } };
    return { key: 'home.soon.inMonths', params: { months: Math.round(days / 30) } };
  }

  releaseDay(value: string, hasTime: boolean): Date {
    // Midnight UTC
    const date = new Date(value);
    return hasTime ? this.startOfDay(date) : new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  }
}
