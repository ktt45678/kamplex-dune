import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-tmdb-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './tmdb-icon.component.html',
  styleUrl: './tmdb-icon.component.scss'
})
export class TmdbIconComponent { }
