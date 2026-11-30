import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'player-fill-icon',
  standalone: true,
  templateUrl: './fill-icon.component.html',
  styleUrl: './fill-icon.component.scss',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FillIconComponent {
  @Input() active: boolean = false;
}
