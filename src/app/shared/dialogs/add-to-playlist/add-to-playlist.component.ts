import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { Checkbox } from 'ashen-ui/checkbox';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged, fromEvent, Subscription } from 'rxjs';

import { Media, PlaylistToAdd } from '../../../core/models';
import { PlaylistsService } from '../../../core/services';
import { MediaVisibility } from '../../../core/enums';
import { CreatePlaylistForm } from '../../../core/interfaces/forms';
import { FirstErrorKeyPipe } from '../../pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { AutofocusDirective } from '../../directives/form-directive/autofocus/autofocus.directive';
import { DisabledControlDirective } from '../../directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../directives/form-directive/form-handler/form-handler.directive';

@Component({
  standalone: true,
  selector: 'app-add-to-playlist',
  templateUrl: './add-to-playlist.component.html',
  styleUrls: ['./add-to-playlist.component.scss'],
  imports: [TranslocoDirective, InputText, Checkbox, Button, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, AutofocusDirective, FormField, FormFieldError, RadioGroup, Radio, ProgressSpinner, FirstErrorKeyPipe, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PlaylistsService]
})
export class AddToPlaylistComponent implements OnInit, OnDestroy {
  // Listen to input search keyup event with viewchild setter
  @ViewChild('inputSearchPlaylists') set listenToInputSearch(input: ElementRef<HTMLInputElement>) {
    this.inputSearchSub?.unsubscribe();
    if (!input) return;
    this.inputSearchSub = fromEvent(input.nativeElement, 'keyup').pipe(debounceTime(200), distinctUntilChanged())
      .subscribe((event: Event) => {
        this.findAllToPlaylist((<HTMLInputElement>event.target).value);
      });
  };
  // Scroll to this form when rendered
  @ViewChild('createPlaylistFormRef') set scrollToPlaylistForm(form: ElementRef<HTMLFormElement>) {
    form?.nativeElement.scrollIntoView();
  };
  inputSearchSub?: Subscription;
  MediaVisibility = MediaVisibility;
  createPlaylistForm: FormGroup<CreatePlaylistForm>;
  loadingPlaylist: boolean = false;
  playlistsToAdd?: PlaylistToAdd[];
  showCreatePlaylistForm: boolean = false;
  loadingPlaylistIds = new Set<string>();

  private data = inject<Media>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private playlistsService: PlaylistsService) {
    this.createPlaylistForm = new FormGroup<CreatePlaylistForm>({
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
      visibility: new FormControl(1, { nonNullable: true, validators: Validators.required })
    });
  }

  ngOnInit(): void {
    this.findAllToPlaylist();
  }

  findAllToPlaylist(search?: string) {
    this.loadingPlaylist = true;
    this.ref.markForCheck();
    if (!this.data) return;
    const mediaId = this.data._id;
    this.playlistsService.findAddToPlaylist({ mediaId, search }).subscribe(playlists => {
      this.playlistsToAdd = playlists;
    }).add(() => {
      this.loadingPlaylist = false;
      this.ref.markForCheck();
    });
  }

  addOrRemoveMedia(playlist: PlaylistToAdd) {
    this.loadingPlaylistIds.add(playlist._id);
    this.ref.markForCheck();
    if (!playlist.hasMedia) {
      this.playlistsService.addToPlaylist(playlist._id, { mediaId: this.data._id }).subscribe({
        next: () => playlist.hasMedia = true,
        error: () => { playlist.hasMedia = false; this.ref.markForCheck(); }
      }).add(() => {
        this.loadingPlaylistIds.delete(playlist._id);
        this.ref.markForCheck();
      });
      return;
    }
    this.playlistsService.removePlaylistItem(playlist._id, { mediaId: this.data._id }).subscribe({
      next: () => playlist.hasMedia = false,
      error: () => { playlist.hasMedia = true; this.ref.markForCheck(); }
    }).add(() => {
      this.loadingPlaylistIds.delete(playlist._id);
      this.ref.markForCheck();
    });
  }

  setShowCreatePlaylistForm(value: boolean) {
    this.showCreatePlaylistForm = value;
  }

  onCreatePlaylistFormSubmit() {
    if (this.createPlaylistForm.invalid) return;
    this.createPlaylistForm.disable({ emitEvent: false });
    const formValue = this.createPlaylistForm.getRawValue();
    this.playlistsService.create({
      name: formValue.name,
      visibility: formValue.visibility,
      mediaId: this.data._id
    }).subscribe({
      next: playlist => {
        this.playlistsToAdd!.unshift({
          _id: playlist._id,
          name: playlist.name,
          itemCount: playlist.itemCount,
          visibility: playlist.visibility,
          createdAt: playlist.createdAt,
          hasMedia: true
        });
        // Keep lenght at 10
        if (this.playlistsToAdd!.length > 10)
          this.playlistsToAdd = this.playlistsToAdd!.slice(0, 10);
        this.createPlaylistForm.controls.name.reset();
      }
    }).add(() => {
      this.createPlaylistForm.enable({ emitEvent: false });
    });
  }

  ngOnDestroy(): void {
    this.inputSearchSub?.unsubscribe();
  }
}
