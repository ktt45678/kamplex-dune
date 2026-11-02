import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'ashen-ui/button';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DropdownOptionDto } from '../../../../core/dto/media';
import { MediaDetails, MediaSubtitle, TVEpisodeDetails } from '../../../../core/models';
import { DestroyService, ItemDataService, MediaService } from '../../../../core/services';
import { fileExtension, maxFileSize } from '../../../../core/validators';
import { AddSubtitleForm } from '../../../../core/interfaces/forms';
import { MediaType } from '../../../../core/enums';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FileUploadComponent } from '../../../../shared/components/file-upload/file-upload.component';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { UPLOAD_SUBTITLE_EXT, UPLOAD_SUBTITLE_SIZE } from '../../../../../environments/config';

@Component({
  standalone: true,
  selector: 'app-add-subtitle',
  templateUrl: './add-subtitle.component.html',
  styleUrls: ['./add-subtitle.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, Select, ListOption, DisabledControlDirective, InvalidControlDirective, FileUploadComponent, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ItemDataService, DestroyService]
})
export class AddSubtitleComponent implements OnInit {
  languages?: DropdownOptionDto[];
  isAddingSubtitle: boolean = false;
  addSubtitleForm: FormGroup<AddSubtitleForm>;

  private dialogRef = inject(SnDialogRef);
  private data = inject<{ media: MediaDetails; episode?: TVEpisodeDetails; file?: File }>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef,
    private translocoService: TranslocoService, private itemDataService: ItemDataService, private mediaService: MediaService,
    private destroyService: DestroyService) {
    const lang = this.translocoService.getActiveLang();
    const file = this.data.file || null;
    this.addSubtitleForm = new FormGroup<AddSubtitleForm>({
      language: new FormControl(lang, Validators.required),
      file: new FormControl(file, [Validators.required, maxFileSize(UPLOAD_SUBTITLE_SIZE), fileExtension(UPLOAD_SUBTITLE_EXT)])
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    const subtitles: MediaSubtitle[] = this.data.media.type === MediaType.MOVIE
      ? this.data.media.movie.subtitles
      : this.data.episode!.subtitles;
    const disabledLanguages = subtitles.map(s => s.lang);
    this.itemDataService.createLanguageList(disabledLanguages).subscribe({
      next: languages => this.languages = languages
    });
  }

  onAddSubtitleFormSubmit(): void {
    if (this.addSubtitleForm.invalid) return;
    this.isAddingSubtitle = true;
    const mediaType = this.data.media.type;
    const mediaId = this.data.media._id;
    const formValue = this.addSubtitleForm.getRawValue();
    if (mediaType === MediaType.MOVIE) {
      this.mediaService.addMovieSubtitle(mediaId, {
        lang: formValue.language!,
        file: formValue.file!
      }).pipe(takeUntil(this.destroyService)).subscribe({
        next: subtitles => {
          this.dialogRef.close(subtitles);
        },
        error: () => {
          this.isAddingSubtitle = false;
          this.ref.markForCheck();
        }
      });
      return;
    }
    const episodeId = this.data.episode!._id;
    this.mediaService.addTVSubtitle(mediaId, episodeId, {
      lang: formValue.language!,
      file: formValue.file!
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: subtitles => {
        this.dialogRef.close(subtitles);
      },
      error: () => {
        this.isAddingSubtitle = false;
        this.ref.markForCheck();
      }
    });
  }

  onAddSubtitleFormCancel(): void {
    this.dialogRef.close();
  }

  addSubtitleToForm(file: File): void {
    const fileControl = this.addSubtitleForm.get('file');
    if (!fileControl) return;
    fileControl.setValue(file);
    if (!fileControl.touched)
      fileControl.markAsTouched();
  }

}
