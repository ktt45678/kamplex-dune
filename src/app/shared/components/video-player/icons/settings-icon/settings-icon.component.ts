import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'player-settings-icon',
  templateUrl: './settings-icon.component.html',
  styleUrl: './settings-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class SettingsIconComponent {

}
