import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-play-circle-icon',
  templateUrl: './play-circle-icon.component.html',
  styleUrl: './play-circle-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class PlayCircleIconComponent {
  @Input() styleClass?: string;
}
