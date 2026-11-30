import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { User } from '../../../core/models';
import { AvatarComponent } from '../avatar';
import { ImageSrcDirective } from '../../directives/image-src';

export type UserAvatarSource = Pick<User, 'username' | 'nickname' | 'avatar'>;

@Component({
  standalone: true,
  selector: 'app-user-avatar',
  templateUrl: './user-avatar.component.html',
  styleUrl: './user-avatar.component.scss',
  imports: [ImageSrcDirective, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block shrink-0 overflow-hidden rounded-full bg-surface-3' }
})
export class UserAvatarComponent {
  readonly user = input.required<UserAvatarSource>();
  // Rendered size hint for browsers that can't measure lazy images: 112px or 40px
  readonly large = input(false);
  readonly labelClass = input('text-sm font-semibold');

  readonly name = computed(() => this.user().nickname || this.user().username);
  readonly initial = computed(() => this.name().charAt(0));
}
