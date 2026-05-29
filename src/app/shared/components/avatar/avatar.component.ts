import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { NgStyle } from '@angular/common';

import { CharColorPipe } from '../../pipes/string-pipe/char-color/char-color.pipe';

@Component({
  standalone: true,
  selector: 'app-avatar',
  templateUrl: './avatar.component.html',
  styleUrls: ['./avatar.component.scss'],
  imports: [NgStyle, CharColorPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvatarComponent {
  @Input() label?: string;
  @Input() styleClass?: string;
  @Input() labelStyleClass?: string;
}
