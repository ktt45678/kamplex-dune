import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgStyle, NgIf } from '@angular/common';

import { CharColorPipe } from '../../pipes/string-pipe/char-color/char-color.pipe';

@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.component.html',
  styleUrls: ['./avatar.component.scss'],
  imports: [NgStyle, NgIf, CharColorPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class AvatarComponent {
  @Input() label?: string;
  @Input() styleClass?: string;
  @Input() labelStyleClass?: string;
}
