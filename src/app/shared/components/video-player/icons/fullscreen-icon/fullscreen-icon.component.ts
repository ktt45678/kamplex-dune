import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-fullscreen-icon',
  standalone: true,
  templateUrl: './fullscreen-icon.component.html',
  styles: [],
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FullscreenIconComponent {
  @Input() active: boolean = false;
}
