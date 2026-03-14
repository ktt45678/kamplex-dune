import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'player-mute-icon',
  templateUrl: './mute-icon.component.html',
  styles: [],
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class MuteIconComponent {
  @Input() muted: boolean = false;
  @Input() volume: number = 0;
}
