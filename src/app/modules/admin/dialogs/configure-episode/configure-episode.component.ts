import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, ChangeDetectionStrategy, Inject, inject, ChangeDetectorRef, Renderer2, ViewChild, AfterViewInit, DOCUMENT } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { TranslocoService, TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';
import { DialogService, SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { TableStyle } from 'ashen-ui/table';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { Textarea } from 'ashen-ui/textarea';
import { InputText } from 'ashen-ui/input-text';
import { InputMask } from 'ashen-ui/input-mask';
import { InputGroup } from 'ashen-ui/input-group';
import { InputNumber, InputNumberStepper } from 'ashen-ui/input-number';
import { Button } from 'ashen-ui/button';
import { take, takeUntil } from 'rxjs';
import { cloneDeep } from 'lodash-es';
import { LazyLoadImageModule } from 'ng-lazyload-image';

import { DropdownOptionDto, UpdateTVEpisodeDto } from '../../../../core/dto/media';
import { DestroyService, ItemDataService, MediaService, QueueUploadService } from '../../../../core/services';
import { fileExtension, maxFileSize, shortDate } from '../../../../core/validators';
import { MediaDetails, MediaStream, MediaSubtitle, TVEpisodeDetails } from '../../../../core/models';
import { AddSubtitleForm, ShortDateForm } from '../../../../core/interfaces/forms';
import { ExtStreamSelected } from '../../../../core/interfaces/events';
import { FileUploadComponent } from '../../../../shared/components/file-upload';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { VideoPlayerComponent } from '../../../../shared/components/video-player/video-player.component';
import { PanelToastDirective } from '../../../../shared/components/vertical-tab/panel-toast.directive';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { TabPanelDirective } from '../../../../shared/components/vertical-tab/tab-panel.directive';
import { VerticalTabComponent } from '../../../../shared/components/vertical-tab/vertical-tab.component';
import { AddSubtitleComponent } from '../add-subtitle';
import { ImageEditorComponent } from '../../../../shared/dialogs/image-editor';
import { AppErrorCode, MediaPStatus, MediaSourceStatus } from '../../../../core/enums';
import { dataURItoBlob, translocoEscape, detectFormChange, secondsToTimeString, timeStringToSeconds } from '../../../../core/utils';
import {
  IMAGE_PREVIEW_SIZE, UPLOAD_STILL_ASPECT_HEIGHT, UPLOAD_STILL_ASPECT_WIDTH, UPLOAD_STILL_MIN_HEIGHT,
  UPLOAD_STILL_MIN_WIDTH, UPLOAD_STILL_SIZE, UPLOAD_SUBTITLE_EXT, UPLOAD_SUBTITLE_SIZE
} from '../../../../../environments/config';

interface UpdateEpisodeForm {
  episodeNumber: FormControl<number>;
  name: FormControl<string>;
  overview: FormControl<string>;
  runtime: FormControl<string | null>;
  airDate: FormGroup<ShortDateForm>;
  visibility: FormControl<number>;
  translate: FormControl<string>;
}

@Component({
  standalone: true,
  selector: 'app-configure-episode',
  templateUrl: './configure-episode.component.html',
  styleUrls: ['./configure-episode.component.scss'],
  imports: [TranslocoDirective, Button, VerticalTabComponent, TabPanelDirective, ReactiveFormsModule, FormHandlerDirective, InputGroup, InputNumber, InputNumberStepper, DisabledControlDirective, InvalidControlDirective, FormField, FormFieldError, InputMask, InputText, LazyLoadImageModule, Textarea, Select, ListOption, RadioGroup, Radio, PanelToastDirective, FileUploadComponent, TableStyle, NgTemplateOutlet, VideoPlayerComponent, ProgressSpinner, FirstErrorKeyPipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ItemDataService,
    DestroyService,
    {
      provide: TRANSLOCO_SCOPE,
      useValue: ['common', 'media', 'languages']
    }
  ]
})
export class ConfigureEpisodeComponent implements OnInit, AfterViewInit {
  @ViewChild('subtitleFileUpload') subtitleFileUpload?: FileUploadComponent;
  MediaSourceStatus = MediaSourceStatus;
  loadingEpisode: boolean = false;
  episode?: TVEpisodeDetails;
  previewStream?: MediaStream;
  updateEpisodeForm: FormGroup<UpdateEpisodeForm>;
  addSubtitleLanguages?: DropdownOptionDto[];
  addSubtitleForm: FormGroup<AddSubtitleForm>;
  updateEpisodeInitValue = {};
  updateEpisodeFormChanged: boolean = false;
  isUpdatingStill: boolean = false;
  isUpdated: boolean = false;
  isUploadingSource: boolean = false;
  showEpisodePlayer: boolean = false;
  stillPreviewName?: string;
  stillPreviewUri?: string;
  days: DropdownOptionDto[] = [];
  months: DropdownOptionDto[] = [];
  years: DropdownOptionDto[] = [];
  languages: DropdownOptionDto[] = [];

  private dialogRef = inject(SnDialogRef);
  private data = inject<{ media: MediaDetails; episode: TVEpisodeDetails }>(SN_DIALOG_DATA);

  constructor(@Inject(DOCUMENT) private document: Document, private ref: ChangeDetectorRef, private renderer: Renderer2,
    private dialogService: DialogService, private mediaService: MediaService,
    private itemDataService: ItemDataService, private queueUploadService: QueueUploadService,
    private translocoService: TranslocoService, private destroyService: DestroyService) {
    const lang = this.translocoService.getActiveLang();
    this.addSubtitleForm = new FormGroup<AddSubtitleForm>({
      language: new FormControl(lang, Validators.required),
      file: new FormControl(null, [Validators.required, maxFileSize(UPLOAD_SUBTITLE_SIZE), fileExtension(UPLOAD_SUBTITLE_EXT)])
    }, { updateOn: 'change' });
    this.updateEpisodeForm = new FormGroup<UpdateEpisodeForm>({
      episodeNumber: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] }),
      name: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
      overview: new FormControl('', { nonNullable: true, validators: [Validators.minLength(10), Validators.maxLength(2000)] }),
      runtime: new FormControl(null, [Validators.required, Validators.min(0), Validators.max(10000)]),
      airDate: new FormGroup<ShortDateForm>({
        day: new FormControl(null),
        month: new FormControl(null),
        year: new FormControl(null)
      }, { validators: shortDate('day', 'month', 'year', true), updateOn: 'change' }),
      visibility: new FormControl(1, { nonNullable: true, validators: Validators.required }),
      translate: new FormControl(lang, { nonNullable: true })
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.loadEpisode();
    this.days = this.itemDataService.createDateList();
    this.months = this.itemDataService.createMonthList();
    this.years = this.itemDataService.createYearList();
    this.itemDataService.createLanguageList().subscribe(languages => this.languages = languages);
  }

  ngAfterViewInit(): void {
    this.dialogRef.setDismissResult(() => this.isUpdated);
  }

  loadEpisode(): void {
    if (!this.data) return;
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.loadingEpisode = true;
    this.mediaService.findOneTVEpisode(mediaId, episodeId).subscribe(episode => {
      this.episode = episode;
      this.patchUpdateEpisodeForm(episode);
      this.loadSubtitleFormData(episode);
    }).add(() => {
      this.loadingEpisode = false;
      this.ref.markForCheck();
    });
  }

  onUpdateEpisodeFormSubmit(): void {
    if (this.updateEpisodeForm.invalid) return;
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.updateEpisodeForm.disable({ emitEvent: false });
    const formValue = this.updateEpisodeForm.getRawValue();
    const runtimeValue = timeStringToSeconds(formValue.runtime)!;
    const updateTVEpisodeDto: UpdateTVEpisodeDto = {
      epNumber: formValue.episodeNumber,
      name: formValue.name,
      overview: formValue.overview,
      runtime: runtimeValue,
      airDate: {
        day: formValue.airDate.day!,
        month: formValue.airDate.month!,
        year: formValue.airDate.year!
      },
      visibility: formValue.visibility
    };
    this.mediaService.updateTVEpisode(mediaId, episodeId, updateTVEpisodeDto).pipe(takeUntil(this.destroyService)).subscribe({
      next: (episode) => {
        this.episode = episode;
        this.updateEpisodeInitValue = cloneDeep(this.updateEpisodeForm.value);
        detectFormChange(this.updateEpisodeForm, this.updateEpisodeInitValue, () => {
          this.updateEpisodeFormChanged = false;
        }, () => {
          this.updateEpisodeFormChanged = true;
        }).pipe(takeUntil(this.destroyService)).subscribe();
        this.isUpdated = true;
      }
    }).add(() => {
      this.updateEpisodeForm.enable({ emitEvent: false });
      this.ref.markForCheck();
    });
  }

  onUpdateEpisodeFormReset(): void {
    this.updateEpisodeForm.reset(this.updateEpisodeInitValue);
    detectFormChange(this.updateEpisodeForm, this.updateEpisodeInitValue, () => {
      this.updateEpisodeFormChanged = false;
    }, () => {
      this.updateEpisodeFormChanged = true;
    }).pipe(takeUntil(this.destroyService)).subscribe();
  }

  onInputStillChange(event: Event): void {
    const element = <HTMLInputElement>event.target;
    if (!element.files?.length || !this.episode) return;
    if (element.files[0].size > IMAGE_PREVIEW_SIZE)
      throw new Error(AppErrorCode.UPLOAD_STILL_TOO_LARGE);
    const dialogRef = this.dialogService.open(ImageEditorComponent, {
      data: {
        aspectRatioWidth: UPLOAD_STILL_ASPECT_WIDTH, aspectRatioHeight: UPLOAD_STILL_ASPECT_HEIGHT,
        minWidth: UPLOAD_STILL_MIN_WIDTH, minHeight: UPLOAD_STILL_MIN_HEIGHT,
        imageFile: element.files[0], maxSize: UPLOAD_STILL_SIZE
      },
      header: this.translocoService.translate('common.imageEditor.header'),
      width: '700px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      const [previewUri, name] = result;
      this.stillPreviewName = name;
      this.stillPreviewUri = previewUri;
      this.ref.markForCheck();
    });
  }

  onUpdateStillSubmit(): void {
    if (!this.stillPreviewName) return;
    this.isUpdatingStill = true;
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    const stillBlob = dataURItoBlob(this.stillPreviewUri!);
    this.mediaService.uploadStill(mediaId, episodeId, stillBlob, this.stillPreviewName).subscribe({
      next: (paritalEpisode) => {
        this.stillPreviewName = undefined;
        this.stillPreviewUri = undefined;
        if (!this.episode) return;
        this.episode = { ...this.episode, ...paritalEpisode };
        this.isUpdated = true;
      }
    }).add(() => {
      this.isUpdatingStill = false;
      this.ref.markForCheck();
    });
  }

  onUpdateStillCancel(): void {
    this.stillPreviewName = undefined;
    this.stillPreviewUri = undefined;
    this.ref.markForCheck();
  }

  deleteStill(event: Event): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    const episodeNumber = this.data.episode.epNumber;
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.episode.deleteStillConfirmation', { episode: episodeNumber }),
      header: this.translocoService.translate('admin.episode.deleteStillConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteStill(mediaId, episodeId).subscribe({
        next: () => {
          if (!this.episode) return;
          this.episode = {
            ...this.episode, stillUrl: undefined, thumbnailStillUrl: undefined, smallStillUrl: undefined, fullStillUrl: undefined,
            stillColor: undefined, stillPlaceholder: undefined
          };
          this.isUpdated = true;
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  patchUpdateEpisodeForm(episode: TVEpisodeDetails): void {
    const runtimeValue = secondsToTimeString(episode.runtime);
    this.updateEpisodeForm.patchValue({
      episodeNumber: episode.epNumber,
      name: episode.name,
      overview: episode.overview || '',
      runtime: runtimeValue,
      airDate: {
        day: episode.airDate.day,
        month: episode.airDate.month,
        year: episode.airDate.year
      },
      visibility: episode.visibility
    });
    this.updateEpisodeInitValue = cloneDeep(this.updateEpisodeForm.value);
    detectFormChange(this.updateEpisodeForm, this.updateEpisodeInitValue, () => {
      this.updateEpisodeFormChanged = false;
    }, () => {
      this.updateEpisodeFormChanged = true;
    }).pipe(takeUntil(this.destroyService)).subscribe();
  }

  loadSubtitleFormData(episode: TVEpisodeDetails): void {
    const disabledLanguages = episode.subtitles.map((s: MediaSubtitle) => s.lang);
    this.itemDataService.createLanguageList(disabledLanguages).subscribe({
      next: languages => this.addSubtitleLanguages = languages
    });
  }

  showAddSubtitleDialog(file: File): void {
    if (!this.episode) return;
    if (file.size > UPLOAD_SUBTITLE_SIZE)
      throw new Error(AppErrorCode.UPLOAD_SUBTITLE_TOO_LARGE);
    this.subtitleFileUpload?.clear();
    const media = this.data.media;
    const dialogRef = this.dialogService.open(AddSubtitleComponent, {
      data: { media: { ...media }, episode: { ...this.episode }, file },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((subtitles: any) => {
      if (!subtitles || !this.episode) return;
      this.episode = { ...this.episode, subtitles };
      this.ref.markForCheck();
    });
  }

  deleteSubtitle(subtitle: MediaSubtitle, event: Event): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteSubtitleConfirmation'),
      header: this.translocoService.translate('admin.media.deleteSubtitleConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteTVSubtitle(mediaId, episodeId, subtitle._id).subscribe({
        next: () => {
          if (!this.episode) return;
          const subtitles = this.episode.subtitles.filter(v => v._id !== subtitle._id);
          this.episode = { ...this.episode, subtitles };
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  checkUploadInQueue(): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.isUploadingSource = this.queueUploadService.isMediaInQueue(`${mediaId}:${episodeId}`);
  }

  uploadSource(file: File): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.queueUploadService.addToQueue(`${mediaId}:${episodeId}`, file, `media/${mediaId}/tv/episodes/${episodeId}/source`, `media/${mediaId}/tv/episodes/${episodeId}/source/:id`);
    this.isUploadingSource = true;
    this.ref.markForCheck();
  }

  showSourcePreview(): void {
    this.showEpisodePlayer = true;
    const mediaId = this.data.media._id;
    const episodeNumber = this.data.episode.epNumber;
    this.mediaService.findTVStreams(mediaId, episodeNumber, { preview: true }).subscribe((episode) => {
      this.previewStream = episode;
      this.ref.markForCheck();
    });
  }

  deleteSource(event: Event): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    const safeEpisodeName = translocoEscape(this.data.episode.epNumber.toString());
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteSourceConfirmation', { name: safeEpisodeName }),
      header: this.translocoService.translate('admin.media.deleteSourceConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteTVSource(mediaId, episodeId).subscribe({
        next: () => {
          if (!this.episode) return;
          this.episode = { ...this.episode, status: MediaSourceStatus.PENDING, pStatus: MediaPStatus.PENDING };
          this.checkUploadInQueue();
          this.isUpdated = true;
        }
      }).add(() => {
        this.renderer.setProperty(element, 'disabled', false);
        this.ref.markForCheck();
      });
    })
  }

  updateExtStreams(event: ExtStreamSelected): void {
    const mediaId = this.data.media._id;
    const episodeId = this.data.episode._id;
    this.mediaService.updateTVEpisode(mediaId, episodeId, { extStreams: event.streams }).subscribe({
      next: () => event.next(),
      error: () => event.error()
    });
  }

  closeDialog(): void {
    this.dialogRef.close(this.isUpdated);
  }

}
