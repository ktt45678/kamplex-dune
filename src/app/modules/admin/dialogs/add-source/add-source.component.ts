import { Component, OnInit, ChangeDetectionStrategy, ViewChild, inject } from '@angular/core';
import { FormControl, FormGroup, NgForm, Validators, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'ashen-ui/button';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DestroyService, QueueUploadService } from '../../../../core/services';
import { fileExtension, maxFileSize } from '../../../../core/validators';
import { MediaType } from '../../../../core/enums';
import { MediaDetails, TVEpisodeDetails } from '../../../../core/models';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FileUploadComponent } from '../../../../shared/components/file-upload/file-upload.component';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { UPLOAD_MEDIA_SOURCE_EXT, UPLOAD_MEDIA_SOURCE_MAX_SIZE } from '../../../../../environments/config';

interface AddSourceForm {
  file: FormControl<File | null>;
}

@Component({
  standalone: true,
  selector: 'app-add-source',
  templateUrl: './add-source.component.html',
  styleUrls: ['./add-source.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, FileUploadComponent, DisabledControlDirective, InvalidControlDirective, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class AddSourceComponent implements OnInit {
  @ViewChild('addSourceFormElement') addSourceFormElement?: NgForm;
  isAddingSource: boolean = false;
  addSourceForm: FormGroup<AddSourceForm>;

  private dialogRef = inject(SnDialogRef);
  private data = inject<{ media: MediaDetails; episode?: TVEpisodeDetails }>(SN_DIALOG_DATA);

  constructor(private queueUploadService: QueueUploadService, private destroyService: DestroyService) {
    this.addSourceForm = new FormGroup<AddSourceForm>({
      file: new FormControl(null,
        [Validators.required, maxFileSize(UPLOAD_MEDIA_SOURCE_MAX_SIZE), fileExtension(UPLOAD_MEDIA_SOURCE_EXT)]
      )
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.addSourceForm.statusChanges.pipe(takeUntil(this.destroyService)).subscribe({
      next: (status) => {
        if (status !== 'VALID') return;
        this.addSourceFormElement?.ngSubmit.emit();
      }
    });
  }

  uploadFile(file: File): void {
    const mediaId = this.data.media._id;
    const mediaType = this.data.media.type;
    if (mediaType === MediaType.MOVIE) {
      this.queueUploadService.addToQueue(mediaId, file, `media/${mediaId}/movie/source`, `media/${mediaId}/movie/source/:id`);
      return;
    }
    const episodeId = this.data.episode!._id;
    this.queueUploadService.addToQueue(`${mediaId}:${episodeId}`, file, `media/${mediaId}/tv/episodes/${episodeId}/source`, `media/${mediaId}/tv/episodes/${episodeId}/source/:id`);
  }

  onAddSourceFormSubmit(): void {
    if (this.addSourceForm.invalid) return;
    this.isAddingSource = true;
    const formValue = this.addSourceForm.getRawValue();
    this.uploadFile(formValue.file!);
    this.dialogRef.close();
  }

  onAddSourceFormCancel(): void {
    this.dialogRef.close();
  }

}
