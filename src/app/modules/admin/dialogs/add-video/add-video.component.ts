import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'ashen-ui/button';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DestroyService, MediaService } from '../../../../core/services';
import { MediaDetails } from '../../../../core/models';
import { SafeUrlPipe } from '../../../../shared/pipes/url-pipe/safe-url/safe-url.pipe';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { YOUTUBE_EMBED_URL } from '../../../../../environments/config';

interface AddVideoForm {
  name: FormControl<string | null>;
  url: FormControl<string>
}

@Component({
  standalone: true,
  selector: 'app-add-video',
  templateUrl: './add-video.component.html',
  styleUrls: ['./add-video.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputText, FormField, FormFieldError, Button, FirstErrorKeyPipe, SafeUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class AddVideoComponent implements OnInit {
  youtubeUrl = YOUTUBE_EMBED_URL;
  isAddingVideo: boolean = false;
  previewVideoKey?: string;
  addVideoForm: FormGroup<AddVideoForm>;

  private dialogRef = inject(SnDialogRef);
  private data = inject<MediaDetails>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private mediaService: MediaService, private destroyService: DestroyService) {
    this.addVideoForm = new FormGroup<AddVideoForm>({
      name: new FormControl('', Validators.maxLength(50)),
      url: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(1000)] })
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.enableVideoPreview();
  }

  enableVideoPreview(): void {
    const urlControl = this.addVideoForm.get('url');
    if (!urlControl) return;
    urlControl.valueChanges.pipe(takeUntil(this.destroyService)).subscribe((value: string) => {
      if (urlControl.valid) {
        const urlMatch = value.match(/.*(?:youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=)([^#\&\?]*).*/);
        if (urlMatch && urlMatch[1].length === 11) {
          this.previewVideoKey = urlMatch[1];
          return;
        }
      }
      this.previewVideoKey = undefined;
    });
  }

  onAddVideoFormSubmit(): void {
    if (this.addVideoForm.invalid) return;
    this.isAddingVideo = true;
    const mediaId = this.data._id;
    const formValue = this.addVideoForm.getRawValue();
    this.mediaService.addVideo(mediaId, {
      name: formValue.name,
      url: formValue.url,
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: (videos) => {
        this.dialogRef.close(videos);
      },
      error: () => {
        this.isAddingVideo = false;
        this.ref.markForCheck();
      }
    });
  }

  onAddVideoFormCancel(): void {
    this.dialogRef.close();
  }

}
