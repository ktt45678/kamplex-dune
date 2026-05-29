import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-subtitle-icon',
  standalone: true,
  templateUrl: './subtitle-icon.component.html',
  styles: [],
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubtitleIconComponent {
  @Input() enabled: boolean = false;
}
