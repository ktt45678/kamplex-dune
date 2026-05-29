import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef, DynamicDialogModule } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { UserDetails } from '../../../../core/models';
import { DestroyService, UsersService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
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
  imports: [DynamicDialogModule, TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, AutofocusDirective, InputTextModule, InvalidControlDirective, ButtonModule, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class UpdateUsernameComponent {
  updateUsernameForm: FormGroup<UpdateUsernameForm>;

  constructor(private ref: ChangeDetectorRef, private dialogRef: DynamicDialogRef,
    private config: DynamicDialogConfig<UserDetails>, private usersService: UsersService,
    private destroyService: DestroyService) {
    this.updateUsernameForm = new FormGroup<UpdateUsernameForm>({
      username: new FormControl(this.config.data!.username || '', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(32)] }),
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(128)] })
    });
  }

  onUpdateUsernameFormSubmit(): void {
    if (this.updateUsernameForm.invalid) return;
    this.updateUsernameForm.disable({ emitEvent: false });
    const formValue = this.updateUsernameForm.getRawValue();
    this.usersService.update(this.config.data!._id, {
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
