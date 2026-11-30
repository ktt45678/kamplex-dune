import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslocoDirective } from '@jsverse/transloco';
import { AutoComplete, AutoCompleteOptionTemplate } from 'ashen-ui/autocomplete';
import { map, of } from 'rxjs';

import { User } from '../../../../core/models';
import { UsersService } from '../../../../core/services';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';

@Component({
  standalone: true,
  selector: 'app-user-picker',
  templateUrl: './user-picker.component.html',
  styleUrl: './user-picker.component.scss',
  imports: [UserAvatarComponent, TranslocoDirective, AutoComplete, AutoCompleteOptionTemplate],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserPickerComponent {
  readonly exclude = input<readonly string[]>([]);
  readonly placeholder = input<string>();
  readonly disabled = input(false);
  readonly picked = output<User>();

  private readonly usersService = inject(UsersService);
  private readonly autocomplete = viewChild<AutoComplete<User>>('search');
  readonly query = signal('');

  private readonly results = rxResource({
    params: () => this.query().trim(),
    stream: ({ params: search }) => search ? this.usersService.findPage({
      search,
      limit: 10
    }).pipe(map(page => page.results)) : of([])
  });

  readonly suggestions = computed(() => {
    const excluded = new Set(this.exclude());
    return (this.results.hasValue() ? this.results.value() : []).filter(user => !excluded.has(user._id));
  });

  pick(user: User): void {
    this.picked.emit(user);
    queueMicrotask(() => this.autocomplete()?.value.set(''));
  }
}
