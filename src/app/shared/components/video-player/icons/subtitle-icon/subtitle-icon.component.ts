import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'player-subtitle-icon',
  templateUrl: './subtitle-icon.component.html',
  styles: [],
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class SubtitleIconComponent {
  @Input() enabled: boolean = false;
}
