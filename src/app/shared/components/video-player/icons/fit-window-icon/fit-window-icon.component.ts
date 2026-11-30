import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-fit-window-icon',
  standalone: true,
  templateUrl: './fit-window-icon.component.html',
  styleUrl: './fit-window-icon.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FitWindowIconComponent {
  @Input() active: boolean = false;
}
