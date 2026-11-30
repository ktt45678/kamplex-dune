import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from 'ashen-ui/button';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  standalone: true,
  selector: 'app-unsaved-changes-bar',
  templateUrl: './unsaved-changes-bar.component.html',
  styleUrls: ['./unsaved-changes-bar.component.scss'],
  imports: [TranslocoDirective, Button],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UnsavedChangesBarComponent {
  readonly visible = input(false);
  readonly saving = input(false);
  readonly formId = input<string>();
  readonly reset = output<void>();
  readonly save = output<void>();

  onReset(): void {
    this.reset.emit();
  }

  onSave(): void {
    this.save.emit();
  }
}
