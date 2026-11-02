import { ChangeDetectionStrategy, ChangeDetectorRef, inject, Component } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DialogFooter, SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { UserDetails } from '../../../../core/models';
import { DestroyService, UsersService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { AutofocusDirective } from '../../../../shared/directives/form-directive/autofocus/autofocus.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';

interface UpdateUsernameForm {
  username: FormControl<string>;
  currentPassword: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-update-username',
  templateUrl: './update-username.component.html',
  styleUrls: ['./update-username.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, AutofocusDirective, InputText, FormField, FormFieldError, Button, FirstErrorKeyPipe, DialogFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class UpdateUsernameComponent {
  updateUsernameForm: FormGroup<UpdateUsernameForm>;

  private dialogRef = inject(SnDialogRef);
  private data = inject<UserDetails>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private usersService: UsersService,
    private destroyService: DestroyService) {
    this.updateUsernameForm = new FormGroup<UpdateUsernameForm>({
      username: new FormControl(this.data.username || '', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(32)] }),
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(128)] })
    });
  }

  onUpdateUsernameFormSubmit(): void {
    if (this.updateUsernameForm.invalid) return;
    this.updateUsernameForm.disable({ emitEvent: false });
    const formValue = this.updateUsernameForm.getRawValue();
    this.usersService.update(this.data._id, {
      username: formValue.username,
      currentPassword: formValue.currentPassword
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: (user) => this.dialogRef.close(user.username),
      error: () => {
        this.updateUsernameForm.enable({ emitEvent: false });
        this.ref.markForCheck();
      }
    });
  }

  onUpdateUsernameFormCancel(): void {
    this.dialogRef.close();
  }
}
