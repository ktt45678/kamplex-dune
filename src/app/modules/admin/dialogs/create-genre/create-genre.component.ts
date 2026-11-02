import { Component, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { SnDialogRef } from 'ashen-ui/dialog';
import { InputText } from 'ashen-ui/input-text';
import { takeUntil } from 'rxjs';

import { DestroyService, GenresService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';

interface CreateGenreForm {
  name: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-create-genre',
  templateUrl: './create-genre.component.html',
  styleUrls: ['./create-genre.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputText, FormField, FormFieldError, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class CreateGenreComponent {
  createGenreForm: FormGroup<CreateGenreForm>;

  private dialogRef = inject(SnDialogRef);

  constructor(private ref: ChangeDetectorRef, private genresService: GenresService,
    private destroyService: DestroyService) {
    this.createGenreForm = new FormGroup<CreateGenreForm>({
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(32)] })
    }, { updateOn: 'change' });
  }

  onCreateGenreFormSubmit(): void {
    if (this.createGenreForm.invalid) return;
    this.createGenreForm.disable({ emitEvent: false });
    const formValue = this.createGenreForm.getRawValue();
    this.genresService.create({
      name: formValue.name
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: () => this.dialogRef.close(true),
      error: () => {
        this.createGenreForm.enable({ emitEvent: false });
        this.ref.markForCheck();
      }
    });
  }

  onCreateGenreFormCancel(): void {
    this.dialogRef.close(false);
  }

}
