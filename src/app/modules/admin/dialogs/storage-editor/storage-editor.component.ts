import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { SN_DIALOG_DATA, SnDialogRef } from 'ashen-ui/dialog';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { InputPassword } from 'ashen-ui/input-password';
import { InputText } from 'ashen-ui/input-text';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';

import { SaveExternalStorageDto } from '../../../../core/dto/external-storages';
import { CloudStorage } from '../../../../core/enums';
import { ExternalStorageSummary } from '../../../../core/models';
import { ExternalStoragesService } from '../../../../core/services';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe';

export interface StorageEditorData {
  storage?: ExternalStorageSummary;
}

type TextKey = 'name' | 'publicUrl' | 'secondPublicUrl' | 'folderId' | 'folderName';

@Component({
  standalone: true,
  selector: 'app-storage-editor',
  templateUrl: './storage-editor.component.html',
  styleUrl: './storage-editor.component.scss',
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, FormField, FormFieldError, InputText,
    InputPassword, SelectButton, SelectOption, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StorageEditorComponent {
  readonly kinds = [{ value: CloudStorage.S3, key: 's3' }, { value: CloudStorage.FILER, key: 'filer' }];
  readonly s3Kind = CloudStorage.S3;

  private readonly dialogRef = inject(SnDialogRef);
  private readonly storagesService = inject(ExternalStoragesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url: ValidatorFn = Validators.pattern(/^https?:\/\/\S+$/);
  private readonly textKeys: TextKey[] = ['name', 'publicUrl', 'secondPublicUrl', 'folderId', 'folderName'];
  readonly storage = inject<StorageEditorData>(SN_DIALOG_DATA, { optional: true })?.storage;

  readonly form = new FormGroup({
    kind: new FormControl(this.storage?.kind ?? CloudStorage.S3, { nonNullable: true }),
    name: new FormControl(this.storage?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    publicUrl: new FormControl(this.storage?.publicUrl ?? '', {
      nonNullable: true,
      validators: [Validators.required, this.url]
    }),
    secondPublicUrl: new FormControl(this.storage?.secondPublicUrl ?? '', {
      nonNullable: true,
      validators: [this.url]
    }),
    folderId: new FormControl(this.storage?.folderId ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(1024)]
    }),
    folderName: new FormControl(this.storage?.folderName ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(1024)]
    }),
    clientId: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4096)] }),
    clientSecret: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4096)] })
  });
  readonly kind = toSignal(this.form.controls.kind.valueChanges, { initialValue: this.form.controls.kind.value });
  readonly saving = signal(false);

  constructor() {
    if (this.storage) {
      this.form.controls.kind.disable();
      return;
    }
    this.form.controls.clientSecret.addValidators(Validators.required);
    this.form.controls.kind.valueChanges.pipe(takeUntilDestroyed()).subscribe(kind => this.updateClientIdRule(kind));
    this.updateClientIdRule(this.form.controls.kind.value);
  }

  setKind(value: unknown): void {
    if (value === CloudStorage.S3 || value === CloudStorage.FILER) this.form.controls.kind.setValue(value);
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const value = this.form.getRawValue();
    const text: Record<TextKey, string> = {
      name: value.name.trim(),
      publicUrl: value.publicUrl.trim(),
      secondPublicUrl: value.secondPublicUrl.trim(),
      folderId: value.folderId.trim().replace(/^\/+|\/+$/g, ''),
      folderName: value.folderName.trim()
    };
    const dto: SaveExternalStorageDto = {};
    if (value.kind === CloudStorage.S3 && value.clientId.trim()) dto.clientId = value.clientId.trim();
    if (value.clientSecret) dto.clientSecret = value.clientSecret;
    const saved = this.storage;
    for (const key of this.textKeys) {
      if (saved) {
        const changed = text[key] !== (saved[key] ?? '');
        if (changed && (text[key] || key === 'folderId' || key === 'folderName')) dto[key] = text[key];
      } else if (text[key]) {
        dto[key] = text[key];
      }
    }
    if (saved && !Object.keys(dto).length) {
      this.dialogRef.close(false);
      return;
    }
    const request = saved ? this.storagesService.update(saved._id, dto) : this.storagesService.create({
      ...dto,
      kind: value.kind
    });
    this.saving.set(true);
    this.form.disable({ emitEvent: false });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: storage => this.dialogRef.close(storage),
      error: () => {
        this.saving.set(false);
        this.form.enable({ emitEvent: false });
        saved && this.form.controls.kind.disable({ emitEvent: false });
      }
    });
  }

  cancel(): void {
    this.dialogRef.close(false);
  }

  private updateClientIdRule(kind: number): void {
    const control = this.form.controls.clientId;
    kind === CloudStorage.S3 ? control.addValidators(Validators.required) : control.removeValidators(Validators.required);
    control.updateValueAndValidity({ emitEvent: false });
  }
}
