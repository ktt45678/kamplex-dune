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

interface UpdateEmailForm {
  email: FormControl<string>;
  currentPassword: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-update-email',
  templateUrl: './update-email.component.html',
  styleUrls: ['./update-email.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, AutofocusDirective, InputText, FormField, FormFieldError, Button, FirstErrorKeyPipe, DialogFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class UpdateEmailComponent {
  updateEmailForm: FormGroup<UpdateEmailForm>;
  updatedEmail?: string;

  private dialogRef = inject(SnDialogRef);
  private data = inject<UserDetails>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private usersService: UsersService,
    private destroyService: DestroyService) {
    this.updateEmailForm = new FormGroup<UpdateEmailForm>({
      email: new FormControl(this.data.email || '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(128)] })
    });
  }

  onUpdateEmailFormSubmit(): void {
    if (this.updateEmailForm.invalid) return;
    this.updateEmailForm.disable({ emitEvent: false });
    const formValue = this.updateEmailForm.getRawValue();
    this.usersService.update(this.data._id, {
      email: formValue.email,
      currentPassword: formValue.currentPassword
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: (user) => {
        this.updatedEmail = user.email;
      },
      error: () => {
        this.updateEmailForm.enable({ emitEvent: false });
      }
    }).add(() => {
      this.ref.markForCheck();
    });
  }

  onUpdateEmailFormCancel(): void {
    this.dialogRef.close();
  }

  onClose(): void {
    this.dialogRef.close(this.updatedEmail);
  }
}
