import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-play-icon',
  standalone: true,
  templateUrl: './play-icon.component.html',
  styles: [],
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlayIconComponent {
  @Input() paused: boolean = false;
}
