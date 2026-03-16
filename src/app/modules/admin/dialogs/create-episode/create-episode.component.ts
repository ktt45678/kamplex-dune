import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, Renderer2, ViewChild, Inject } from '@angular/core';
import { DOCUMENT, NgIf } from '@angular/common';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CdkStep, CdkStepperPrevious, CdkStepperNext } from '@angular/cdk/stepper';
import { TranslocoService, TRANSLOCO_SCOPE, TranslocoDirective } from '@ngneat/transloco';
import { DialogService, DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { addDays } from 'date-fns';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { InputTextModule } from 'primeng/inputtext';
import { InputMaskModule } from 'primeng/inputmask';
import { InputNumberModule } from 'primeng/inputnumber';
import { EMPTY, first, Observable, switchMap, takeUntil } from 'rxjs';
import { cloneDeep } from 'lodash-es';

import { AddSubtitleComponent } from '../add-subtitle';
import { StepperComponent } from '../../../../shared/components/stepper';
import { FileUploadComponent } from '../../../../shared/components/file-upload';
import { ImageEditorComponent } from '../../../../shared/dialogs/image-editor';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { AutofocusDirective } from '../../../../shared/directives/form-directive/autofocus/autofocus.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { AddTVEpisodeDto, DropdownOptionDto, UpdateTVEpisodeDto } from '../../../../core/dto/media';
import { MediaDetails, MediaSubtitle, ShortDate, TVEpisode, TVEpisodeDetails } from '../../../../core/models';
import { DestroyService, ItemDataService, MediaService, QueueUploadService } from '../../../../core/services';
import { shortDate } from '../../../../core/validators';
import { ShortDateForm } from '../../../../core/interfaces/forms';
import { AppErrorCode } from '../../../../core/enums';
import { ExtStreamSelected } from '../../../../core/interfaces/events';
import { dataURItoBlob, detectFormChange, fixNestedDialogFocus, replaceDialogHideMethod, secondsToTimeString, timeStringToSeconds } from '../../../../core/utils';
import {
  IMAGE_PREVIEW_MIMES, IMAGE_PREVIEW_SIZE, UPLOAD_STILL_ASPECT_HEIGHT, UPLOAD_STILL_ASPECT_WIDTH, UPLOAD_STILL_MIN_HEIGHT,
  UPLOAD_STILL_MIN_WIDTH, UPLOAD_STILL_SIZE, UPLOAD_SUBTITLE_SIZE
} from '../../../../../environments/config';

interface CreateEpisodeForm {
  episodeNumber: FormControl<number>;
  name: FormControl<string>;
  overview: FormControl<string>;
  runtime: FormControl<string | null>;
  airDate: FormGroup<ShortDateForm>;
  visibility: FormControl<number>;
}

interface UpdateEpisodeForm extends CreateEpisodeForm { }

@Component({
    selector: 'app-create-episode',
    templateUrl: './create-episode.component.html',
    styleUrls: ['./create-episode.component.scss'],
    imports: [TranslocoDirective, StepperComponent, CdkStep, NgIf, ReactiveFormsModule, FormHandlerDirective, InputNumberModule, DisabledControlDirective, AutofocusDirective, InvalidControlDirective, InputMaskModule, InputTextModule, InputTextareaModule, DropdownModule, RadioButtonModule, ButtonModule, FileUploadComponent, CdkStepperPrevious, CdkStepperNext, FirstErrorKeyPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        ItemDataService,
        DestroyService,
        {
            provide: TRANSLOCO_SCOPE,
            useValue: 'common'
        }
    ]
})
export class CreateEpisodeComponent implements OnInit {
  @ViewChild('stepper') stepper?: StepperComponent;
  @ViewChild('stillFileUpload') stillFileUpload?: FileUploadComponent;
  @ViewChild('subtitleFileUpload') subtitleFileUpload?: FileUploadComponent;
  createEpisodeForm: FormGroup<CreateEpisodeForm>;
  updateEpisodeForm: FormGroup<UpdateEpisodeForm>;
  episode?: TVEpisodeDetails;
  hasStill: boolean = false;
  isUpdatingStill: boolean = false;
  isUploadingSource: boolean = false;
  updateFormChanged: boolean = false;
  subtitleCount: number = 0;
  updateEpisodeInitValue: {} = {};
  days: DropdownOptionDto[] = [];
  months: DropdownOptionDto[] = [];
  years: DropdownOptionDto[] = [];

  constructor(@Inject(DOCUMENT) private document: Document, private ref: ChangeDetectorRef, private dialogRef: DynamicDialogRef,
    private dialogService: DialogService, private config: DynamicDialogConfig<{ media: MediaDetails, episodes: TVEpisode[] }>,
    private renderer: Renderer2, private translocoService: TranslocoService, private mediaService: MediaService,
    private queueUploadService: QueueUploadService, private itemDataService: ItemDataService,
    private destroyService: DestroyService) {
    // Create episode form
    this.createEpisodeForm = new FormGroup<CreateEpisodeForm>({
      episodeNumber: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(10000)] }),
      name: new FormControl('', { nonNullable: true, validators: Validators.maxLength(500) }),
      overview: new FormControl('', { nonNullable: true, validators: [Validators.minLength(10), Validators.maxLength(2000)] }),
      runtime: new FormControl(null, [Validators.required, Validators.min(0), Validators.max(10000)]),
      airDate: new FormGroup<ShortDateForm>({
        day: new FormControl(null),
        month: new FormControl(null),
        year: new FormControl(null)
      }, { validators: shortDate('day', 'month', 'year', true), updateOn: 'change' }),
      visibility: new FormControl(1, { nonNullable: true, validators: Validators.required })
    }, { updateOn: 'change' });
    // Update episode form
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
      visibility: new FormControl(1, { nonNullable: true, validators: Validators.required })
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.patchCreateEpisodeForm();
    this.days = this.itemDataService.createDateList();
    this.months = this.itemDataService.createMonthList();
    this.years = this.itemDataService.createYearList();
  }

  ngAfterViewInit(): void {
    replaceDialogHideMethod(this.dialogService, () => {
      this.closeDialog();
    }, this.dialogRef);
  }

  patchCreateEpisodeForm(): void {
    const media = this.config.data!.media;
    const episodes = this.config.data!.episodes;
    let newAirDate: ShortDate;
    let newEpisodeNumber;
    let newEpisodeRuntime;
    if (episodes?.length) {
      // Based on last created episode
      const lastEpisode = episodes.reduce((prev, current) => (prev.epNumber > current.epNumber) ? prev : current);
      //const lastEpisode = episodes[episodes.length - 1];
      const lastAirDate = new Date(lastEpisode.airDate.year, lastEpisode.airDate.month - 1, lastEpisode.airDate.day);
      const newAirDate_ = addDays(lastAirDate, 7);
      newAirDate = { day: newAirDate_.getDate(), month: newAirDate_.getMonth() + 1, year: newAirDate_.getFullYear() };
      newEpisodeNumber = lastEpisode.epNumber + 1;
      newEpisodeRuntime = lastEpisode.runtime;
    } else {
      newAirDate = { ...media.releaseDate };
      newEpisodeNumber = 1;
      newEpisodeRuntime = media.runtime;
    }
    const runtimeValue = secondsToTimeString(newEpisodeRuntime);
    this.createEpisodeForm.patchValue({
      episodeNumber: newEpisodeNumber,
      runtime: runtimeValue,
      airDate: newAirDate
    });
  }

  onCreateEpisodeFormSubmit(): void {
    if (this.createEpisodeForm.invalid) return;
    this.createEpisodeForm.disable({ emitEvent: false });
    const mediaId = this.config.data!.media._id;
    const formValue = this.createEpisodeForm.getRawValue();
    const runtimeValue = timeStringToSeconds(formValue.runtime)!;
    const addTVEpisodeDto: AddTVEpisodeDto = ({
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
    });
    this.mediaService.addTVEpisode(mediaId, addTVEpisodeDto).pipe(takeUntil(this.destroyService)).subscribe({
      next: (episode) => {
        this.episode = episode;
        this.patchUpdateEpisodeForm(episode);
        this.ref.markForCheck();
        this.stepper?.next();
      }
    }).add(() => {
      this.createEpisodeForm.enable({ emitEvent: false });
    });
  }

  onCreateEpisodeFormCancel(): void {
    this.dialogRef.close();
  }

  patchUpdateEpisodeForm(episode: TVEpisodeDetails): void {
    const runtimeValue = secondsToTimeString(episode.runtime);
    this.updateEpisodeForm.patchValue({
      episodeNumber: episode.epNumber,
      name: episode.name,
      overview: episode.overview,
      runtime: runtimeValue,
      airDate: {
        day: episode.airDate.day,
        month: episode.airDate.month,
        year: episode.airDate.year
      },
      visibility: episode.visibility
    });
    this.updateEpisodeInitValue = cloneDeep(this.updateEpisodeForm.value);
    this.detectUpdateEpisodeFormChange();
  }

  detectUpdateEpisodeFormChange(): void {
    detectFormChange(this.updateEpisodeForm, this.updateEpisodeInitValue, () => {
      this.updateFormChanged = false;
    }, () => {
      this.updateFormChanged = true;
    }).pipe(takeUntil(this.destroyService)).subscribe();
  }

  onUpdateEpisodeFormSubmit(): void {
    if (!this.updateFormChanged)
      return this.stepper?.next();
    if (!this.episode || this.updateEpisodeForm.invalid) return;
    this.updateEpisodeForm.disable({ emitEvent: false });
    const mediaId = this.config.data!.media._id;
    const formValue = this.updateEpisodeForm.getRawValue();
    const runtimeValue = timeStringToSeconds(formValue.runtime)!;
    const updateTVEpisodeDto: UpdateTVEpisodeDto = ({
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
    });
    this.mediaService.updateTVEpisode(mediaId, this.episode._id, updateTVEpisodeDto).pipe(takeUntil(this.destroyService)).subscribe({
      next: (episode) => {
        this.episode = episode;
        this.updateEpisodeInitValue = cloneDeep(this.updateEpisodeForm.value);
        this.detectUpdateEpisodeFormChange();
        this.ref.markForCheck();
        this.stepper?.next();
      }
    }).add(() => {
      this.updateEpisodeForm.enable({ emitEvent: false });
    });
  }

  onUpdateEpisodeFormReset(): void {
    this.updateEpisodeForm.reset(this.updateEpisodeInitValue);
    this.detectUpdateEpisodeFormChange();
  }

  onInputStillChange(file: File): void {
    if (!this.episode) return;
    if (file.size > IMAGE_PREVIEW_SIZE)
      throw new Error(AppErrorCode.UPLOAD_STILL_TOO_LARGE);
    if (!IMAGE_PREVIEW_MIMES.includes(file.type))
      throw new Error(AppErrorCode.UPLOAD_STILL_UNSUPORTED);
    const mediaId = this.config.data!.media._id;
    this.editImage({
      aspectRatioWidth: UPLOAD_STILL_ASPECT_WIDTH, aspectRatioHeight: UPLOAD_STILL_ASPECT_HEIGHT,
      minWidth: UPLOAD_STILL_MIN_WIDTH, minHeight: UPLOAD_STILL_MIN_HEIGHT,
      imageFile: file, maxSize: UPLOAD_STILL_SIZE
    }).pipe(switchMap(result => {
      if (!result) return EMPTY;
      const [previewUri, name] = result;
      const stillBlob = dataURItoBlob(previewUri);
      return this.mediaService.uploadStill(mediaId, this.episode!._id, stillBlob, name);
    })).subscribe(paritalEpisode => {
      this.stillFileUpload?.clear();
      this.episode = { ...this.episode, ...paritalEpisode };
      this.hasStill = true;
      this.ref.markForCheck();
    });
  }

  editImage(data: any): Observable<string[] | null> {
    const dialogRef = this.dialogService.open(ImageEditorComponent, {
      data: data,
      header: this.translocoService.translate('common.imageEditor.header'),
      width: '700px',
      modal: true,
      dismissableMask: false,
      styleClass: 'p-dialog-header-sm'
    });
    fixNestedDialogFocus(dialogRef, this.dialogRef, this.dialogService, this.renderer, this.document);
    return dialogRef.onClose.pipe(first());
  }

  showAddSubtitleDialog(file?: File): void {
    if (!this.episode) return;
    if (file && file.size > UPLOAD_SUBTITLE_SIZE)
      throw new Error(AppErrorCode.UPLOAD_SUBTITLE_TOO_LARGE);
    this.subtitleFileUpload?.clear();
    const media = this.config.data!.media;
    const dialogRef = this.dialogService.open(AddSubtitleComponent, {
      data: { media: { ...media }, episode: { ...this.episode }, file: file },
      width: '500px',
      modal: true,
      dismissableMask: false,
      styleClass: 'p-dialog-header-sm',
      contentStyle: { 'margin-top': '-1.5rem' }
    });
    dialogRef.onClose.pipe(first()).subscribe((subtitles: MediaSubtitle[]) => {
      if (!subtitles || !this.episode) return;
      this.episode.subtitles = subtitles;
      this.subtitleCount++;
      this.ref.markForCheck();
    });
    fixNestedDialogFocus(dialogRef, this.dialogRef, this.dialogService, this.renderer, this.document);
  }

  uploadSource(file: File): void {
    if (!this.episode) return;
    const mediaId = this.config.data!.media._id;
    const episodeId = this.episode._id;
    this.queueUploadService.addToQueue(`${mediaId}:${episodeId}`, file, `media/${mediaId}/tv/episodes/${episodeId}/source`, `media/${mediaId}/tv/episodes/${episodeId}/source/:id`);
    this.isUploadingSource = true;
    this.ref.markForCheck();
  }

  updateExtStreams(event: ExtStreamSelected): void {
    if (!this.episode) return;
    const mediaId = this.config.data!.media._id;
    this.mediaService.updateTVEpisode(mediaId, this.episode._id, { extStreams: event.streams }).subscribe({
      next: () => event.next(),
      error: () => event.error()
    });
  }

  closeDialog(): void {
    this.dialogRef.close(this.episode);
  }

}
