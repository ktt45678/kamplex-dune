import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'player-fit-window-icon',
  templateUrl: './fit-window-icon.component.html',
  styles: [],
  imports: [NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class FitWindowIconComponent {
  @Input() active: boolean = false;
}
