import { ChangeDetectionStrategy, ChangeDetectorRef, inject, Component } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DialogFooter, SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { RegexPattern } from '../../../../core/enums';
import { UserDetails } from '../../../../core/models';
import { DestroyService, UsersService } from '../../../../core/services';
import { controlMatches } from '../../../../core/validators';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldSuffix, FormFieldError } from 'ashen-ui/form-field';
import { AutofocusDirective } from '../../../../shared/directives/form-directive/autofocus/autofocus.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';

interface UpdatePasswordForm {
  currentPassword: FormControl<string>;
  password: FormControl<string>;
  confirmPassword: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-update-password',
  templateUrl: './update-password.component.html',
  styleUrls: ['./update-password.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, AutofocusDirective, InputText, FormField, FormFieldSuffix, FormFieldError, Button, FirstErrorKeyPipe, DialogFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class UpdatePasswordComponent {
  updatePasswordForm: FormGroup<UpdatePasswordForm>;
  showPassword: boolean = false;

  private dialogRef = inject(SnDialogRef);
  private data = inject<UserDetails>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private usersService: UsersService,
    private destroyService: DestroyService) {
    this.updatePasswordForm = new FormGroup<UpdatePasswordForm>({
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(128)] }),
      password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128), Validators.pattern(RegexPattern.ACCOUNT_PASSWORD)] }),
      confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required], updateOn: 'blur' })
    }, { validators: [controlMatches('confirmPassword', 'password')] });
  }

  onUpdatePasswordFormSubmit(): void {
    if (this.updatePasswordForm.invalid) return;
    this.updatePasswordForm.disable({ emitEvent: false });
    const formValue = this.updatePasswordForm.getRawValue();
    this.usersService.update(this.data._id, {
      currentPassword: formValue.currentPassword,
      password: formValue.password
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: () => this.dialogRef.close(true),
      error: () => {
        this.updatePasswordForm.enable({ emitEvent: false });
        this.ref.markForCheck();
      }
    });
  }

  onUpdatePasswordFormCancel(): void {
    this.dialogRef.close();
  }
}
