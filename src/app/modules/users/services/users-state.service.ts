import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { UserDetails } from '../../../core/models';
import { AuthService } from '../../../core/services';

@Injectable()
export class UsersStateService {
  private readonly authService = inject(AuthService);

  readonly user = signal<UserDetails | null>(null);
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });
  readonly isOwnProfile = computed(() => {
    const user = this.user();
    const currentUser = this.currentUser();
    return !!user && !!currentUser && user._id === currentUser._id;
  });
}
