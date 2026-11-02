import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, Renderer2, Inject, inject, OnDestroy, ViewChild, AfterViewInit, DOCUMENT } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { TranslocoService, TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';
import { DialogService, SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Tooltip } from 'ashen-ui/tooltip';
import { Dialog } from 'ashen-ui/dialog';
import { Toggle } from 'ashen-ui/toggle';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { Chip } from 'ashen-ui/chip';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { InputMask } from 'ashen-ui/input-mask';
import { Textarea } from 'ashen-ui/textarea';
import { InputText } from 'ashen-ui/input-text';
import { Button } from 'ashen-ui/button';
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from 'ashen-ui/menu';
import { TableStyle } from 'ashen-ui/table';
import { take, map, merge, Observable, takeUntil, tap } from 'rxjs';
import { cloneDeep } from 'lodash-es';
import { LazyLoadImageModule } from 'ng-lazyload-image';

import { MediaDetails, MediaStream, MediaVideo, MediaSubtitle, TVEpisode, Genre, Production, Tag } from '../../../../core/models';
import { DestroyService, GenresService, ItemDataService, MediaService, ProductionsService, QueueUploadService, TagsService } from '../../../../core/services';
import { WsService } from '../../../../shared/modules/ws';
import { DropdownOptionDto, UpdateMediaDto } from '../../../../core/dto/media';
import { MediaChange, MediaVideoChange } from '../../../../core/interfaces/ws';
import { AddVideoComponent } from '../add-video';
import { UpdateVideoComponent } from '../update-video';
import { AddSubtitleComponent } from '../add-subtitle';
import { CreateEpisodeComponent } from '../create-episode';
import { ConfigureEpisodeComponent } from '../configure-episode';
import { AddSourceComponent } from '../add-source';
import { FileUploadComponent } from '../../../../shared/components/file-upload';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { SafeUrlPipe } from '../../../../shared/pipes/url-pipe/safe-url/safe-url.pipe';
import { TimePipe } from '../../../../shared/pipes/date-time-pipe/time/time.pipe';
import { ShortDatePipe } from '../../../../shared/pipes/date-time-pipe/short-date/short-date.pipe';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { VideoPlayerComponent } from '../../../../shared/components/video-player/video-player.component';
import { PanelToastDirective } from '../../../../shared/components/vertical-tab/panel-toast.directive';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';
import { TabPanelDirective } from '../../../../shared/components/vertical-tab/tab-panel.directive';
import { VerticalTabComponent } from '../../../../shared/components/vertical-tab/vertical-tab.component';
import { AutoComplete, AutoCompleteSummaryTemplate } from 'ashen-ui/autocomplete';
import { fileExtension, maxFileSize, shortDate } from '../../../../core/validators';
import { AddSubtitleForm, ExternalIdsForm, MediaScannerForm, ShortDateForm } from '../../../../core/interfaces/forms';
import { ExtStreamSelected } from '../../../../core/interfaces/events';
import { ImageEditorComponent } from '../../../../shared/dialogs/image-editor';
import { dataURItoBlob, detectFormChange, translocoEscape, timeStringToSeconds, secondsToTimeString } from '../../../../core/utils';
import { AppErrorCode, MediaPStatus, MediaSourceStatus, MediaStatus, MediaType, SocketMessage, SocketRoom } from '../../../../core/enums';
import {
  UPLOAD_SUBTITLE_EXT, UPLOAD_SUBTITLE_SIZE, YOUTUBE_EMBED_URL, YOUTUBE_THUMBNAIL_URL, IMAGE_PREVIEW_SIZE, UPLOAD_POSTER_SIZE,
  UPLOAD_BACKDROP_SIZE, UPLOAD_POSTER_MIN_WIDTH, UPLOAD_POSTER_MIN_HEIGHT, UPLOAD_BACKDROP_MIN_WIDTH,
  UPLOAD_BACKDROP_MIN_HEIGHT, UPLOAD_POSTER_ASPECT_WIDTH, UPLOAD_POSTER_ASPECT_HEIGHT, UPLOAD_BACKDROP_ASPECT_WIDTH,
  UPLOAD_BACKDROP_ASPECT_HEIGHT
} from '../../../../../environments/config';

interface UpdateMediaForm {
  title: FormControl<string>;
  originalTitle: FormControl<string | null>;
  overview: FormControl<string>;
  originalLanguage: FormControl<string | null>;
  genres: FormControl<Genre[] | null>;
  producers: FormControl<Production[] | null>;
  studios: FormControl<Production[] | null>;
  tags: FormControl<Tag[] | null>;
  runtime: FormControl<string | null>;
  adult: FormControl<boolean>;
  releaseDate: FormGroup<ShortDateForm>;
  lastAirDate?: FormGroup<ShortDateForm>;
  visibility: FormControl<number>;
  status: FormControl<string>;
  externalIds: FormGroup<ExternalIdsForm>;
  scanner: FormGroup<MediaScannerForm>;
  updateTimestamp: FormControl<boolean>;
}

@Component({
  standalone: true,
  selector: 'app-configure-media',
  templateUrl: './configure-media.component.html',
  styleUrls: ['./configure-media.component.scss'],
  imports: [TranslocoDirective, Button, VerticalTabComponent, TabPanelDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputText, InvalidControlDirective, FormField, FormFieldError, Textarea, InputMask, Select, ListOption, AutoComplete, AutoCompleteSummaryTemplate, Chip, RadioGroup, Radio, Toggle, PanelToastDirective, LazyLoadImageModule, Menu, MenuItem, MenuSeparator, MenuTrigger, TableStyle, Dialog, FileUploadComponent, NgTemplateOutlet, VideoPlayerComponent, Tooltip, ProgressSpinner, FirstErrorKeyPipe, ShortDatePipe, TimePipe, SafeUrlPipe, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ItemDataService,
    DestroyService,
    {
      provide: TRANSLOCO_SCOPE,
      useValue: ['common', 'languages']
    }
  ]
})
export class ConfigureMediaComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('subtitleFileUpload') subtitleFileUpload?: FileUploadComponent;
  MediaType = MediaType;
  MediaStatus = MediaStatus;
  MediaPStatus = MediaPStatus;
  MediaSourceStatus = MediaSourceStatus;
  loadingMedia: boolean = false;
  loadingVideo: boolean = false;
  loadingEpisodes: boolean = false;
  displayVideo: boolean = false;
  isDeletingVideo: boolean = false;
  isUpdatingPoster: boolean = false;
  isUpdatingBackdrop: boolean = false;
  isUploadingSource: boolean = false;
  isAddingSubtitle: boolean = false;
  isUpdated: boolean = false;
  updateMediaFormChanged: boolean = false;
  showMoviePlayer: boolean = false;
  activeVideoIndex: number = 0;
  youtubeUrl = YOUTUBE_EMBED_URL;
  youtubeThumbnailUrl = YOUTUBE_THUMBNAIL_URL;
  media?: MediaDetails;
  episodes?: TVEpisode[];
  previewStream?: MediaStream;
  addSubtitleForm: FormGroup<AddSubtitleForm>;
  updateMediaForm: FormGroup<UpdateMediaForm>;
  updateMediaInitValue: {} = {};
  posterPreviewName?: string;
  backdropPreviewName?: string;
  posterPreviewUri?: string;
  backdropPreviewUri?: string;
  days: DropdownOptionDto[] = [];
  months: DropdownOptionDto[] = [];
  years: DropdownOptionDto[] = [];
  languages: DropdownOptionDto[] = [];
  genreSuggestions: Genre[] = [];
  productionSuggestions: Production[] = [];
  tagSuggestions: Tag[] = [];
  compareById = (a: any, b: any) => a._id === b._id;
  removeFromControl(control: any, item: any): void {
    control.setValue((control.value || []).filter((i: any) => i._id !== item._id));
  }
  currentMenuEpisode?: TVEpisode;

  isEpisodeUploadDisabled(episode: TVEpisode): boolean {
    const mediaId = this.data?._id;
    return episode.status !== MediaSourceStatus.PENDING || this.queueUploadService.isMediaInQueue(`${mediaId}:${episode._id}`);
  }

  private dialogRef = inject(SnDialogRef);
  private data = inject<MediaDetails>(SN_DIALOG_DATA);

  constructor(@Inject(DOCUMENT) private document: Document, private ref: ChangeDetectorRef, private renderer: Renderer2,
    private dialogService: DialogService, private mediaService: MediaService,
    private itemDataService: ItemDataService, private genresService: GenresService, private productionsService: ProductionsService,
    private tagsService: TagsService, private queueUploadService: QueueUploadService,
    private wsService: WsService, private translocoService: TranslocoService, private destroyService: DestroyService) {
    const mediaType = this.data.type || MediaType.MOVIE;
    const lang = this.translocoService.getActiveLang();
    this.updateMediaForm = new FormGroup<UpdateMediaForm>({
      title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(500)] }),
      originalTitle: new FormControl('', [Validators.maxLength(500)]),
      overview: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(2000)] }),
      originalLanguage: new FormControl(''),
      genres: new FormControl(null),
      producers: new FormControl(null),
      studios: new FormControl(null),
      tags: new FormControl(null),
      runtime: new FormControl(null, [Validators.required]),
      adult: new FormControl(false, { nonNullable: true, validators: Validators.required }),
      releaseDate: new FormGroup<ShortDateForm>({
        day: new FormControl(null),
        month: new FormControl(null),
        year: new FormControl(null)
      }, { validators: shortDate('day', 'month', 'year', true), updateOn: 'change' }),
      visibility: new FormControl(1, { nonNullable: true, validators: Validators.required }),
      status: new FormControl(MediaStatus.RELEASED, { nonNullable: true, validators: Validators.required }),
      externalIds: new FormGroup<ExternalIdsForm>({
        tmdb: new FormControl(null, { validators: [Validators.min(0), Validators.maxLength(10)] }),
        imdb: new FormControl(null, { validators: Validators.maxLength(10) }),
        aniList: new FormControl(null, { validators: [Validators.min(0), Validators.maxLength(10)] }),
        mal: new FormControl(null, { validators: [Validators.min(0), Validators.maxLength(10)] })
      }, { updateOn: 'change' }),
      scanner: new FormGroup<MediaScannerForm>({
        enabled: new FormControl(false, { nonNullable: true })
      }, { updateOn: 'change' }),
      updateTimestamp: new FormControl(true, { nonNullable: true })
    }, { updateOn: 'change' });
    if (mediaType === MediaType.TV) {
      this.updateMediaForm.addControl('lastAirDate', new FormGroup<ShortDateForm>({
        day: new FormControl(null),
        month: new FormControl(null),
        year: new FormControl(null)
      }, { validators: shortDate('day', 'month', 'year', false), updateOn: 'change' }));
      this.updateMediaForm.controls.scanner.addControl('tvSeason', new FormControl(null));
    }
    this.addSubtitleForm = new FormGroup<AddSubtitleForm>({
      language: new FormControl(lang, Validators.required),
      file: new FormControl(null, [Validators.required, maxFileSize(UPLOAD_SUBTITLE_SIZE), fileExtension(UPLOAD_SUBTITLE_EXT)])
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.loadMedia();
    this.checkUploadInQueue();
    this.initSocket();
    this.days = this.itemDataService.createDateList();
    this.months = this.itemDataService.createMonthList();
    this.years = this.itemDataService.createYearList();
    this.itemDataService.createLanguageList().subscribe(languages => this.languages = languages);
  }

  initSocket(): void {
    const mediaId = this.data._id;
    const connect$ = this.wsService.fromEvent('connect').pipe(tap(() => {
      this.wsService.joinRoom(`${SocketRoom.ADMIN_MEDIA_DETAILS}:${mediaId}`);
    }));
    const refreshMedia$ = this.wsService.fromEvent<MediaChange>(SocketMessage.REFRESH_MEDIA).pipe(tap(() => this.loadMedia(false)));
    const refreshMediaVideos$ = this.wsService.fromEvent<MediaVideoChange>(SocketMessage.REFRESH_MEDIA_VIDEOS)
      .pipe(tap(data => this.updateMediaVideos(data.videos)));
    const refreshMovieSubtitles$ = this.wsService.fromEvent<MediaVideoChange>(SocketMessage.REFRESH_MOVIE_SUBTITLES)
      .pipe(tap(data => this.updateMediaVideos(data.videos)));
    const mediaProcessingSuccess$ = this.wsService.fromEvent<MediaChange>(SocketMessage.MEDIA_PROCESSING_SUCCESS)
      .pipe(tap(() => this.updateMovieSourceStatus(MediaSourceStatus.DONE)));
    const mediaProcessingFailure$ = this.wsService.fromEvent<MediaChange>(SocketMessage.MEDIA_PROCESSING_FAILURE)
      .pipe(tap(() => this.updateMovieSourceStatus(MediaSourceStatus.PENDING)));
    const deleteMovieSource$ = this.wsService.fromEvent<MediaChange>(SocketMessage.DELETE_MOVIE_SOURCE)
      .pipe(tap(() => this.updateMovieSourceStatus(MediaSourceStatus.PENDING)));
    merge(connect$, refreshMedia$, refreshMediaVideos$, refreshMovieSubtitles$, mediaProcessingSuccess$,
      mediaProcessingFailure$, deleteMovieSource$)
      .pipe(takeUntil(this.destroyService)).subscribe();
  }

  ngAfterViewInit(): void {
    this.dialogRef.setDismissResult(() => this.isUpdated);
  }

  updateMovieSourceStatus(status: MediaSourceStatus): void {
    if (!this.media) return;
    this.media = { ...this.media, movie: { ...this.media.movie, status } };
    this.ref.markForCheck();
  }

  updateMediaVideos(videos: MediaVideo[]): void {
    if (!this.media) return;
    this.media = { ...this.media, videos };
    this.ref.markForCheck();
  }

  updateMediaSubtitles(subtitles: MediaSubtitle[]): void {
    if (!this.media) return;
    this.media = { ...this.media, movie: { ...this.media.movie, subtitles } };
    this.ref.markForCheck();
  }

  loadMedia(showLoading: boolean = true): void {
    if (!this.data) return;
    const mediaId = this.data._id;
    showLoading && (this.loadingMedia = true);
    this.mediaService.findOne(mediaId, { includeHiddenEps: true, includeUnprocessedEps: true }).subscribe(media => {
      this.media = media;
      if (media.type === MediaType.TV) {
        this.episodes = media.tv.episodes;
      }
      this.patchUpdateMediaForm(media);
    }).add(() => {
      showLoading && (this.loadingMedia = false);
      this.ref.markForCheck();
    });
  }

  loadEpisodes(showLoading: boolean = true): void {
    const mediaType = this.data.type;
    if (mediaType !== MediaType.TV) return;
    const mediaId = this.data._id;
    showLoading && (this.loadingEpisodes = true);
    this.mediaService.findAllTVEpisodes(mediaId, {
      includeHidden: true,
      includeUnprocessed: true
    }).subscribe(episodes => {
      this.episodes = episodes;
      showLoading && (this.loadingEpisodes = false);
      this.ref.markForCheck();
    });
  }

  loadGenreSuggestions(search?: string): void {
    this.genresService.findGenreSuggestions(search).subscribe({
      next: genres => this.genreSuggestions = genres
    }).add(() => this.ref.markForCheck());
  }

  loadProductionSuggestions(search?: string): void {
    this.productionsService.findProductionSuggestions(search).subscribe({
      next: productions => this.productionSuggestions = productions
    }).add(() => this.ref.markForCheck());
  }

  loadTagSuggestions(search?: string): void {
    this.tagsService.findTagSuggestions(search).subscribe({
      next: tags => this.tagSuggestions = tags
    }).add(() => this.ref.markForCheck());
  }

  onUpdateMediaFormSubmit(): void {
    if (!this.media || this.updateMediaForm.invalid) return;
    this.updateMediaForm.disable({ emitEvent: false });
    const mediaId = this.data._id;
    const formValue = this.updateMediaForm.getRawValue();
    const genreIds = formValue.genres?.map(g => g._id) || [];
    const producerIds = formValue.producers?.map(p => p._id) || [];
    const studioIds = formValue.studios?.map(p => p._id) || [];
    const tagIds = formValue.tags?.map(p => p._id) || [];
    const runtimeValue = timeStringToSeconds(formValue.runtime)!;
    const updateMediaDto: UpdateMediaDto = {
      title: formValue.title,
      originalTitle: formValue.originalTitle || null,
      overview: formValue.overview,
      genres: genreIds,
      originalLang: formValue.originalLanguage,
      studios: studioIds,
      producers: producerIds,
      tags: tagIds,
      runtime: runtimeValue,
      adult: formValue.adult,
      releaseDate: {
        day: formValue.releaseDate.day!,
        month: formValue.releaseDate.month!,
        year: formValue.releaseDate.year!
      },
      visibility: formValue.visibility,
      status: formValue.status,
      externalIds: formValue.externalIds,
      scanner: {
        enabled: formValue.scanner.enabled
      },
      updateTimestamp: formValue.updateTimestamp
    };
    if (this.media.type === MediaType.TV) {
      if (formValue.lastAirDate) {
        if (formValue.lastAirDate.day && formValue.lastAirDate.month && formValue.lastAirDate.year) {
          updateMediaDto.lastAirDate = {
            day: formValue.lastAirDate.day,
            month: formValue.lastAirDate.month,
            year: formValue.lastAirDate.year
          }
        } else {
          updateMediaDto.lastAirDate = null;
        }
      }
      if (formValue.scanner.tvSeason) {
        updateMediaDto.scanner!.tvSeason = formValue.scanner.tvSeason;
      }
    }
    this.mediaService.update(mediaId, updateMediaDto).pipe(takeUntil(this.destroyService)).subscribe(media => {
      this.media = media;
      this.detectUpdateMediaFormChange();
      this.isUpdated = true;
    }).add(() => {
      this.updateMediaForm.enable({ emitEvent: false });
      this.ref.markForCheck();
    });
  }

  onUpdateMediaFormReset(): void {
    this.updateMediaForm.reset(this.updateMediaInitValue);
    this.detectUpdateMediaFormChange();
  }

  onInputPosterChange(event: Event): void {
    const element = <HTMLInputElement>event.target;
    if (!element.files?.length || !this.media) return;
    if (element.files[0].size > IMAGE_PREVIEW_SIZE)
      throw new Error(AppErrorCode.UPLOAD_POSTER_TOO_LARGE);
    this.editImage({
      aspectRatioWidth: UPLOAD_POSTER_ASPECT_WIDTH, aspectRatioHeight: UPLOAD_POSTER_ASPECT_HEIGHT,
      minWidth: UPLOAD_POSTER_MIN_WIDTH, minHeight: UPLOAD_POSTER_MIN_HEIGHT,
      imageFile: element.files[0], maxSize: UPLOAD_POSTER_SIZE
    }).subscribe(result => {
      if (!result) return;
      const [previewUri, name] = result;
      this.posterPreviewName = name;
      this.posterPreviewUri = previewUri;
      this.ref.markForCheck();
    });
  }

  onInputBackdropChange(event: Event): void {
    const element = <HTMLInputElement>event.target;
    if (!element.files?.length || !this.media) return;
    if (element.files[0].size > IMAGE_PREVIEW_SIZE)
      throw new Error(AppErrorCode.UPLOAD_BACKDROP_TOO_LARGE);
    this.editImage({
      aspectRatioWidth: UPLOAD_BACKDROP_ASPECT_WIDTH, aspectRatioHeight: UPLOAD_BACKDROP_ASPECT_HEIGHT,
      minWidth: UPLOAD_BACKDROP_MIN_WIDTH, minHeight: UPLOAD_BACKDROP_MIN_HEIGHT,
      imageFile: element.files[0], maxSize: UPLOAD_BACKDROP_SIZE
    }).subscribe(result => {
      if (!result) return;
      const [previewUri, name] = result;
      this.backdropPreviewName = name;
      this.backdropPreviewUri = previewUri;
      this.ref.markForCheck();
    });
  }

  editImage(data: any): Observable<string[] | null> {
    const dialogRef = this.dialogService.open<ImageEditorComponent, string[] | null>(ImageEditorComponent, {
      data: data,
      header: this.translocoService.translate('common.imageEditor.header'),
      width: '700px',
    });
    return dialogRef.afterClosed().pipe(take(1), map((result) => result ?? null));
  }

  onUpdatePosterSubmit(): void {
    if (!this.posterPreviewName) return;
    this.isUpdatingPoster = true;
    const mediaId = this.data._id;
    const posterBlob = dataURItoBlob(this.posterPreviewUri!);
    this.mediaService.uploadPoster(mediaId, posterBlob, this.posterPreviewName).subscribe({
      next: (paritalMedia) => {
        this.posterPreviewName = undefined;
        this.posterPreviewUri = undefined;
        if (!this.media) return;
        this.media = { ...this.media, ...paritalMedia };
        this.isUpdated = true;
      }
    }).add(() => {
      this.isUpdatingPoster = false;
      this.ref.markForCheck();
    });
  }

  onUpdateBackdropSubmit(): void {
    if (!this.backdropPreviewName) return;
    this.isUpdatingBackdrop = true;
    const mediaId = this.data._id;
    const backdropBlob = dataURItoBlob(this.backdropPreviewUri!);
    this.mediaService.uploadBackdrop(mediaId, backdropBlob, this.backdropPreviewName).subscribe({
      next: (paritalMedia) => {
        this.backdropPreviewName = undefined;
        this.backdropPreviewUri = undefined;
        if (!this.media) return;
        this.media = { ...this.media, ...paritalMedia };
      }
    }).add(() => {
      this.isUpdatingBackdrop = false;
      this.ref.markForCheck();
    });
  }

  onUpdatePosterCancel(): void {
    this.posterPreviewName = undefined;
    this.posterPreviewUri = undefined;
    this.ref.markForCheck();
  }

  onUpdateBackdropCancel(): void {
    this.backdropPreviewName = undefined;
    this.backdropPreviewUri = undefined;
    this.ref.markForCheck();
  }

  deletePoster(event: Event): void {
    const mediaId = this.data._id;
    const safeMediaTitle = translocoEscape(this.data.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deletePosterConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deletePosterConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deletePoster(mediaId).subscribe({
        next: () => {
          if (!this.media) return;
          this.media = {
            ...this.media, posterUrl: undefined, thumbnailPosterUrl: undefined, smallPosterUrl: undefined, fullPosterUrl: undefined,
            posterColor: undefined, posterPlaceholder: undefined
          };
          this.isUpdated = true;
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  deleteBackdrop(event: Event): void {
    const mediaId = this.data._id;
    const safeMediaTitle = translocoEscape(this.data.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteBackdropConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deleteBackdropConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteBackdrop(mediaId).subscribe({
        next: () => {
          if (!this.media) return;
          this.media = {
            ...this.media, backdropUrl: undefined, thumbnailBackdropUrl: undefined, smallBackdropUrl: undefined,
            fullBackdropUrl: undefined, backdropColor: undefined, backdropPlaceholder: undefined
          };
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  loadVideos(): void {
    const mediaId = this.data._id;
    this.loadingVideo = true;
    this.mediaService.findAllVideos(mediaId).subscribe(videos => {
      if (!this.media) return;
      this.media = { ...this.media, videos };
    }).add(() => {
      this.loadingVideo = false;
      this.ref.markForCheck();
    });
  }

  viewVideo(index: number): void {
    if (this.loadingVideo) return;
    this.activeVideoIndex = index;
    this.displayVideo = true;
  }

  showAddVideoDialog(): void {
    if (!this.media) return;
    const dialogRef = this.dialogService.open<AddVideoComponent, MediaVideo[]>(AddVideoComponent, {
      data: { ...this.media },
      width: '700px'
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((videos) => {
      if (!videos || !this.media) return;
      this.media = { ...this.media, videos: [...videos] };
      this.ref.markForCheck();
    });
  }

  showUpdateVideoDialog(video: MediaVideo): void {
    if (!this.media) return;
    const dialogRef = this.dialogService.open<UpdateVideoComponent, MediaVideo[]>(UpdateVideoComponent, {
      data: { media: { ...this.media }, video: { ...video } },
      width: '700px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((videos) => {
      if (!videos || !this.media) return;
      this.media = { ...this.media, videos };
      this.ref.markForCheck();
    });
  }

  deleteVideo(video: MediaVideo, event: Event): void {
    const mediaId = this.data._id;
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteVideoConfirmation'),
      header: this.translocoService.translate('admin.media.deleteVideoConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteVideo(mediaId, video._id).subscribe({
        next: () => {
          if (!this.media) return;
          const videos = this.media.videos.filter(v => v._id !== video._id);
          this.media = { ...this.media, videos: [...videos] };
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  showAddSubtitleDialog(file?: File, episode?: TVEpisode): void {
    if (!this.media) return;
    if (file && file.size > UPLOAD_SUBTITLE_SIZE)
      throw new Error(AppErrorCode.UPLOAD_SUBTITLE_TOO_LARGE);
    this.subtitleFileUpload?.clear();
    const dialogRef = this.dialogService.open<AddSubtitleComponent, MediaSubtitle[]>(AddSubtitleComponent, {
      data: { media: { ...this.media }, episode: episode ? { ...episode } : undefined, file: file },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((subtitles) => {
      if (!subtitles || !this.media) return;
      this.media = { ...this.media, movie: { ...this.media.movie, subtitles } };
      this.ref.markForCheck();
    });
  }

  onAddSubtitleFormCancel(): void {
    this.addSubtitleForm.reset();
  }

  deleteSubtitle(subtitle: MediaSubtitle, event: Event): void {
    const mediaId = this.data._id;
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteSubtitleConfirmation'),
      header: this.translocoService.translate('admin.media.deleteSubtitleConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteMovieSubtitle(mediaId, subtitle._id).subscribe({
        next: () => {
          if (!this.media) return;
          const subtitles = this.media.movie.subtitles.filter(v => v._id !== subtitle._id);
          this.media = { ...this.media, movie: { ...this.media.movie, subtitles } };
        },
        error: () => {
          this.renderer.setProperty(element, 'disabled', false);
        }
      }).add(() => this.ref.markForCheck());
    })
  }

  showAddSourceDialog(episode?: TVEpisode): void {
    if (!this.media) return;
    const dialogRef = this.dialogService.open(AddSourceComponent, {
      data: { media: { ...this.media }, episode: episode ? { ...episode } : undefined },
      width: '500px',
    });
    //dialogRef.afterClosed().pipe(take(1)).subscribe() => {
    //});
  }

  checkUploadInQueue(): void {
    const mediaId = this.data._id;
    this.isUploadingSource = this.queueUploadService.isMediaInQueue(mediaId);
  }

  uploadSource(file: File): void {
    const mediaId = this.data._id;
    this.queueUploadService.addToQueue(mediaId, file, `media/${mediaId}/movie/source`, `media/${mediaId}/movie/source/:id`);
    this.isUploadingSource = true;
    this.ref.markForCheck();
  }

  showSourcePreview(): void {
    this.showMoviePlayer = true;
    const mediaId = this.data._id;
    this.mediaService.findMovieStreams(mediaId, { preview: true }).subscribe((movie) => {
      this.previewStream = movie;
      this.ref.markForCheck();
    });
  }

  deleteSource(event: Event): void {
    const mediaId = this.data._id;
    const safeMediaTitle = translocoEscape(this.data.title);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteSourceConfirmation', { name: safeMediaTitle }),
      header: this.translocoService.translate('admin.media.deleteSourceConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      const element = event.target instanceof HTMLButtonElement ? event.target : <HTMLButtonElement>(<HTMLSpanElement>event.target).parentElement;
      this.renderer.setProperty(element, 'disabled', true);
      this.mediaService.deleteMovieSource(mediaId).subscribe({
        next: () => {
          if (!this.media) return;
          this.media.movie.status = MediaSourceStatus.PENDING;
          this.media.pStatus = MediaPStatus.PENDING;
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
    const mediaId = this.data._id;
    this.mediaService.update(mediaId, { extStreams: event.streams }).subscribe({
      next: () => event.next(),
      error: () => event.error()
    });
  }

  showCreateEpisodeDialog(): void {
    if (!this.media || !this.episodes) return;
    const dialogRef = this.dialogService.open<CreateEpisodeComponent, TVEpisode>(CreateEpisodeComponent, {
      data: { media: { ...this.media }, episodes: [...this.episodes] },
      width: '980px',
      panelClass: 'max-h-full',
      bodyClass: 'p-0 overflow-y-hidden'
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((episode) => {
      if (!episode || !this.episodes) return;
      this.episodes.push(episode);
      this.isUpdated = true;
      this.ref.markForCheck();
    });
  }

  showConfigureEpisodeDialog(episode: TVEpisode): void {
    if (!this.media) return;
    const dialogRef = this.dialogService.open<ConfigureEpisodeComponent, boolean>(ConfigureEpisodeComponent, {
      data: { media: { ...this.media }, episode: { ...episode } },
      width: '1280px',
      // Full viewport height like the old dialog. The panel overflows the
      // container's padding evenly, so it reaches both screen edges.
      height: '100vh',
      maxHeight: '100vh',
      closable: false,
      bodyClass: 'p-0 overflow-y-hidden'
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((updated) => {
      if (!updated || !this.media) return;
      this.loadEpisodes(true);
    });
  }

  showDeleteEpisodeDialog(episode: TVEpisode): void {
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.media.deleteEpisodeConfirmation', { episodeNumber: episode.epNumber }),
      header: this.translocoService.translate('admin.media.deleteEpisodeConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      this.deleteEpisode(episode);
    })
  }

  deleteEpisode(episode: TVEpisode): void {
    const mediaId = this.data._id;
    this.loadingEpisodes = true;
    this.ref.markForCheck();
    this.mediaService.deleteTVEpisode(mediaId, episode._id).subscribe({
      next: () => this.loadEpisodes(true)
    }).add(() => this.ref.markForCheck());
  }

  patchUpdateMediaForm(media: MediaDetails): void {
    const runtimeValue = secondsToTimeString(media.runtime);
    this.updateMediaForm.patchValue({
      title: media.title,
      originalTitle: media.originalTitle || '',
      overview: media.overview,
      originalLanguage: media.originalLang || null,
      genres: media.genres,
      studios: media.studios,
      producers: media.producers,
      tags: media.tags,
      runtime: runtimeValue,
      adult: media.adult,
      releaseDate: {
        day: media.releaseDate.day,
        month: media.releaseDate.month,
        year: media.releaseDate.year
      },
      visibility: media.visibility,
      status: media.status,
      externalIds: media.externalIds,
      scanner: {
        enabled: media.scanner?.enabled || false
      }
    });
    if (media.type === MediaType.TV) {
      this.updateMediaForm.patchValue({
        lastAirDate: {
          day: media.tv.lastAirDate?.day,
          month: media.tv.lastAirDate?.month,
          year: media.tv.lastAirDate?.year
        },
        scanner: {
          tvSeason: media.scanner?.tvSeason
        }
      });
    }
    this.updateMediaInitValue = cloneDeep(this.updateMediaForm.value);
    this.detectUpdateMediaFormChange();
  }

  detectUpdateMediaFormChange(): void {
    detectFormChange(this.updateMediaForm, this.updateMediaInitValue, () => {
      this.updateMediaFormChanged = false;
    }, () => {
      this.updateMediaFormChanged = true;
    }).pipe(takeUntil(this.destroyService)).subscribe();
  }

  blockScroll(): void {
    this.renderer.addClass(this.document.body, 'p-overflow-hidden');
  }

  closeDialog(): void {
    this.dialogRef.close(this.isUpdated);
  }

  ngOnDestroy(): void {
    const mediaId = this.data._id;
    this.wsService.leaveRoom(`${SocketRoom.ADMIN_MEDIA_DETAILS}:${mediaId}`);
  }

}
