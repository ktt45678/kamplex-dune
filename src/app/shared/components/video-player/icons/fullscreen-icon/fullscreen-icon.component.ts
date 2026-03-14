import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'player-fullscreen-icon',
  templateUrl: './fullscreen-icon.component.html',
  styles: [],
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class FullscreenIconComponent {
  @Input() active: boolean = false;
}
