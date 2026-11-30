import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-mute-icon',
  standalone: true,
  templateUrl: './mute-icon.component.html',
  styleUrl: './mute-icon.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MuteIconComponent {
  @Input() muted: boolean = false;
  @Input() volume: number = 0;
}
