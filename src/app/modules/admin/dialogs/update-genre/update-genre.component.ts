import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { Toggle } from 'ashen-ui/toggle';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { UpdateGenreDto } from '../../../../core/dto/genres';
import { DropdownOptionDto } from '../../../../core/dto/media';
import { Genre } from '../../../../core/models';
import { DestroyService, GenresService, ItemDataService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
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
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputText, FormField, FormFieldError, Toggle, Select, ListOption, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ItemDataService, DestroyService]
})
export class UpdateGenreComponent implements OnInit {
  updateGenreForm: FormGroup<UpdateGenreForm>;
  translateOptions: DropdownOptionDto[] = [];

  private dialogRef = inject(SnDialogRef);
  private data = inject<Genre>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private genresService: GenresService, private itemDataService: ItemDataService, private destroyService: DestroyService) {
    this.updateGenreForm = new FormGroup<UpdateGenreForm>({
      name: new FormControl(this.data.name || '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(32)] }),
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
    this.genresService.update(this.data._id, params).pipe(takeUntil(this.destroyService)).subscribe({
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
