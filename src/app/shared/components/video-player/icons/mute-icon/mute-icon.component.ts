import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-mute-icon',
  standalone: true,
  templateUrl: './mute-icon.component.html',
  styles: [],
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MuteIconComponent {
  @Input() muted: boolean = false;
  @Input() volume: number = 0;
}
