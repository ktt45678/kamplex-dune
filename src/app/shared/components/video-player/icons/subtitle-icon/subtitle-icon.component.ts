import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-subtitle-icon',
  standalone: true,
  templateUrl: './subtitle-icon.component.html',
  styleUrl: './subtitle-icon.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubtitleIconComponent {
  @Input() enabled: boolean = false;
}
