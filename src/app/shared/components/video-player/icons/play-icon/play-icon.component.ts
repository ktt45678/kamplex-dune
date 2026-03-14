import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'player-play-icon',
  templateUrl: './play-icon.component.html',
  styles: [],
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class PlayIconComponent {
  @Input() paused: boolean = false;
}
