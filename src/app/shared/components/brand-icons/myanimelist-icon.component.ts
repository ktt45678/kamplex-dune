import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-myanimelist-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './myanimelist-icon.component.html',
  styleUrl: './myanimelist-icon.component.scss'
})
export class MyAnimeListIconComponent { }
