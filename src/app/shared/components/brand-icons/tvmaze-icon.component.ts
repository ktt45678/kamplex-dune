import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-tvmaze-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './tvmaze-icon.component.html',
  styleUrl: './tvmaze-icon.component.scss'
})
export class TvmazeIconComponent { }
