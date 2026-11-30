import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { formatDistanceToNowStrict, Locale } from 'date-fns';
import { enUS, vi } from 'date-fns/locale';

@Pipe({
  name: 'distanceDate',
  standalone: true
})
export class DistanceDatePipe implements PipeTransform {
  private readonly locales: Record<string, Locale> = { en: enUS, vi: vi };
  private readonly translocoService = inject(TranslocoService);

  transform(value: string | Date | null | undefined): string | null {
    if (!value)
      return null;
    const lang = this.translocoService.getActiveLang();
    return formatDistanceToNowStrict(new Date(value), { addSuffix: true, locale: this.locales[lang] });
  }
}
