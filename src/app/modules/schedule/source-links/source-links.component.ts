import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { AniListIconComponent, TmdbIconComponent, TvmazeIconComponent } from '../../../shared/components/brand-icons';
import { SourceLink, SourceSite } from '../schedule.models';

@Component({
  standalone: true,
  selector: 'app-source-links',
  imports: [TranslocoDirective, AniListIconComponent, TmdbIconComponent, TvmazeIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative z-1 flex items-center gap-1' },
  templateUrl: './source-links.component.html',
  styleUrl: './source-links.component.scss'
})
export class SourceLinksComponent {
  readonly sites: Record<SourceSite, { name: string; color: string }> = {
    anilist: { name: 'AniList', color: '#3db4f2' },
    tvmaze: { name: 'TVmaze', color: '#3c948b' },
    tmdb: { name: 'TMDB', color: '#01b4e4' }
  };

  readonly links = input.required<SourceLink[]>();
}
