import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged, fromEvent, Subscription } from 'rxjs';

import { MediaVisibility } from '../../../core/enums';
import { Playlist, PlaylistToAdd } from '../../../core/models';
import { PlaylistsService } from '../../../core/services';
import { DisabledControlDirective } from '../../directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../directives/form-directive/form-handler/form-handler.directive';

interface AddAllItemsForm {
  playlistId: FormControl<string | null>;
  skipAlreadyAdded: FormControl<boolean>;
}

@Component({
  standalone: true,
  selector: 'app-add-all-to-playlist',
  templateUrl: './add-all-to-playlist.component.html',
  styleUrls: ['./add-all-to-playlist.component.scss'],
  imports: [TranslocoDirective, InputText, ReactiveFormsModule, FormHandlerDirective, RadioGroup, Radio, DisabledControlDirective, Button, ProgressSpinner, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AddAllToPlaylistComponent implements OnInit, OnDestroy {
  // Listen to input search keyup event with viewchild setter
  @ViewChild('inputSearchPlaylists') set listenToInputSearch(input: ElementRef<HTMLInputElement>) {
    this.inputSearchSub?.unsubscribe();
    if (!input) return;
    this.inputSearchSub = fromEvent(input.nativeElement, 'keyup').pipe(debounceTime(200), distinctUntilChanged())
      .subscribe((event: Event) => {
        this.findAllToPlaylist((<HTMLInputElement>event.target).value);
      });
  };
  inputSearchSub?: Subscription;
  MediaVisibility = MediaVisibility;
  addAllItemsForm: FormGroup<AddAllItemsForm>;
  loadingPlaylist: boolean = false;
  playlistsToAdd?: PlaylistToAdd[];
  addingItems: boolean = false;

  private dialogRef = inject(SnDialogRef);
  private data = inject<Playlist>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private playlistsService: PlaylistsService) {
    this.addAllItemsForm = new FormGroup<AddAllItemsForm>({
      playlistId: new FormControl(null, { nonNullable: true, validators: Validators.required }),
      skipAlreadyAdded: new FormControl(false, { nonNullable: true, validators: Validators.required })
    });
  }

  ngOnInit(): void {
    this.findAllToPlaylist();
  }

  findAllToPlaylist(search?: string) {
    this.loadingPlaylist = true;
    this.ref.markForCheck();
    this.playlistsService.findAddToPlaylist({ search }).subscribe(playlists => {
      this.playlistsToAdd = playlists;
    }).add(() => {
      this.loadingPlaylist = false;
      this.ref.markForCheck();
    });
  }

  onAddAllItemsFormSubmit() {
    if (this.addAllItemsForm.invalid) return;
    this.addAllItemsForm.disable({ emitEvent: false });
    const formValue = this.addAllItemsForm.getRawValue();
    this.playlistsService.addAllToPlaylist(formValue.playlistId!, {
      playlistId: this.data._id,
      skipAlreadyAdded: formValue.skipAlreadyAdded
    }).subscribe({
      next: () => {
        this.dialogRef.close();
      },
      error: () => {
        this.addAllItemsForm.enable({ emitEvent: false });
      }
    });
  }

  ngOnDestroy(): void {
    this.inputSearchSub?.unsubscribe();
  }
}
