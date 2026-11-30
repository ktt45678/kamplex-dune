import { inject, ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RadioGroup, Radio } from 'ashen-ui/radio-group';
import { cloneDeep } from 'lodash-es';
import { TranslocoDirective } from '@jsverse/transloco';
import { catchError, debounceTime, first, of, switchMap, takeUntil, tap } from 'rxjs';

import { MediaVisibility, UserVisibility } from '../../../../../core/enums';
import { UserDetails } from '../../../../../core/models';
import { AuthService, DestroyService, UsersService } from '../../../../../core/services';
import { DisabledControlDirective, FormHandlerDirective } from '../../../../../shared/directives/form-directive';
import { SettingsFeedbackService } from '../../../services/settings-feedback.service';

interface UpdatePrivacyForm {
  historyVisibility: FormControl<number>;
  ratingVisibility: FormControl<number>;
  defaultPlaylistVisibility: FormControl<number>;
}

@Component({
  standalone: true,
  selector: 'app-privacy-settings',
  templateUrl: './privacy-settings.component.html',
  styleUrls: ['./privacy-settings.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, RadioGroup, Radio, DisabledControlDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class PrivacySettingsComponent implements OnInit {
  private readonly settingsFeedback = inject(SettingsFeedbackService);
  currentUser: UserDetails | null = null;
  updatePrivacyForm: FormGroup<UpdatePrivacyForm>;

  constructor(private ref: ChangeDetectorRef, private authService: AuthService, private usersService: UsersService,
    private destroyService: DestroyService) {
    this.updatePrivacyForm = new FormGroup<UpdatePrivacyForm>({
      historyVisibility: new FormControl(UserVisibility.PRIVATE, { nonNullable: true }),
      ratingVisibility: new FormControl(UserVisibility.PUBLIC, { nonNullable: true }),
      defaultPlaylistVisibility: new FormControl(MediaVisibility.UNLISTED, { nonNullable: true })
    });
  }

  ngOnInit(): void {
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe((user) => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
    this.authService.currentUser$.pipe(first()).subscribe((user) => {
      if (!user) return;
      this.patchUpdatePrivacyForm(user);
    });
    this.detectFormUpdate();
  }

  patchUpdatePrivacyForm(user: UserDetails): void {
    this.updatePrivacyForm.patchValue({
      historyVisibility: user.settings!.historyList.visibility,
      ratingVisibility: user.settings!.ratingList.visibility,
      defaultPlaylistVisibility: user.settings!.playlist.visibility
    }, { emitEvent: false });
  }

  detectFormUpdate(): void {
    // History visibility
    this.updatePrivacyForm.controls.historyVisibility.valueChanges.pipe(debounceTime(500), switchMap(value => {
      return this.usersService.updateSettings(this.currentUser!._id, { historyList: { visibility: value } })
        .pipe(catchError(() => of(null)));
    }), tap(settings => {
      if (!settings) {
        this.updatePrivacyForm.controls.historyVisibility.setValue(this.currentUser!.settings!.historyList.visibility, {
          emitEvent: false
        });
        return;
      }
      const updatedUser = cloneDeep(this.currentUser!);
      updatedUser.settings!.historyList.visibility = settings!.historyList.visibility;
      this.authService.currentUser = updatedUser;
      this.settingsFeedback.saved();
    }), takeUntil(this.destroyService)).subscribe();
    // Rating visibility
    this.updatePrivacyForm.controls.ratingVisibility.valueChanges.pipe(debounceTime(500), switchMap(value => {
      return this.usersService.updateSettings(this.currentUser!._id, { ratingList: { visibility: value } })
        .pipe(catchError(() => of(null)));
    }), tap(settings => {
      if (!settings) {
        this.updatePrivacyForm.controls.ratingVisibility.setValue(this.currentUser!.settings!.ratingList.visibility, {
          emitEvent: false
        });
        return;
      }
      const updatedUser = cloneDeep(this.currentUser!);
      updatedUser.settings!.ratingList.visibility = settings!.ratingList.visibility;
      this.authService.currentUser = updatedUser;
      this.settingsFeedback.saved();
    }), takeUntil(this.destroyService)).subscribe();
    // Default playlist visibility
    this.updatePrivacyForm.controls.defaultPlaylistVisibility.valueChanges.pipe(debounceTime(500), switchMap(value => {
      return this.usersService.updateSettings(this.currentUser!._id, { playlist: { visibility: value } })
        .pipe(catchError(() => of(null)));
    }), tap(settings => {
      if (!settings) {
        this.updatePrivacyForm.controls.defaultPlaylistVisibility
          .setValue(this.currentUser!.settings!.playlist.visibility, {
            emitEvent: false
          });
        return;
      }
      const updatedUser = cloneDeep(this.currentUser!);
      updatedUser.settings!.playlist.visibility = settings!.playlist.visibility;
      this.authService.currentUser = updatedUser;
      this.settingsFeedback.saved();
    }), takeUntil(this.destroyService)).subscribe();
  }
}
