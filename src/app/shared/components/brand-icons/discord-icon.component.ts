import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-discord-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block size-3' },
  templateUrl: './discord-icon.component.html',
  styleUrl: './discord-icon.component.scss'
})
export class DiscordIconComponent { }
