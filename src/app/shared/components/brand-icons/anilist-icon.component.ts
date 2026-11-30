import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-anilist-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './anilist-icon.component.html',
  styleUrl: './anilist-icon.component.scss'
})
export class AniListIconComponent { }
