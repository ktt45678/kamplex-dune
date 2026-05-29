import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { UpdateGenreDto } from '../../../../core/dto/genres';
import { DropdownOptionDto } from '../../../../core/dto/media';
import { Genre } from '../../../../core/models';
import { DestroyService, GenresService, ItemDataService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';

interface UpdateGenreForm {
  name: FormControl<string>;
  isTranslation: FormControl<boolean>;
  translate: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-update-genre',
  templateUrl: './update-genre.component.html',
  styleUrls: ['./update-genre.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputTextModule, InvalidControlDirective, InputSwitchModule, DropdownModule, ButtonModule, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ItemDataService, DestroyService]
})
export class UpdateGenreComponent implements OnInit {
  updateGenreForm: FormGroup<UpdateGenreForm>;
  translateOptions: DropdownOptionDto[] = [];

  constructor(private ref: ChangeDetectorRef, private dialogRef: DynamicDialogRef, private config: DynamicDialogConfig<Genre>,
    private genresService: GenresService, private itemDataService: ItemDataService, private destroyService: DestroyService) {
    this.updateGenreForm = new FormGroup<UpdateGenreForm>({
      name: new FormControl(this.config.data!.name || '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(32)] }),
      isTranslation: new FormControl(false, { nonNullable: true }),
      translate: new FormControl({ value: 'vi', disabled: true }, { nonNullable: true })
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.itemDataService.createTranslateOptions().subscribe({
      next: options => this.translateOptions = options
    });
  }

  onUpdateGenreFormSubmit(): void {
    if (this.updateGenreForm.invalid) return;
    this.updateGenreForm.disable({ emitEvent: false });
    const formValue = this.updateGenreForm.getRawValue();
    const params: UpdateGenreDto = {
      name: formValue.name
    };
    formValue.isTranslation && (params.translate = this.updateGenreForm.value.translate);
    this.genresService.update(this.config.data!._id, params).pipe(takeUntil(this.destroyService)).subscribe({
      next: () => this.dialogRef.close(true),
      error: () => {
        this.updateGenreForm.enable({ emitEvent: false });
        this.ref.markForCheck();
      }
    });
  }

  onUpdateGenreFormCancel(): void {
    this.dialogRef.close(false);
  }

}
