import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-simkl-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './simkl-icon.component.html',
  styleUrl: './simkl-icon.component.scss'
})
export class SimklIconComponent { }
