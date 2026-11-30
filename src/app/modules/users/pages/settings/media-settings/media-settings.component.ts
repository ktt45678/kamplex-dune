import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Toggle } from 'ashen-ui/toggle';
import { Slider } from 'ashen-ui/slider';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { finalize, first, map } from 'rxjs';

import { LanguageOptionDto } from '../../../../../core/dto/common';
import { AuthService, UsersService } from '../../../../../core/services';
import { detectFormChange, readLocalPlayerSettings, writeLocalPlayerSettings } from '../../../../../core/utils';
import { SelectOrderComponent } from '../../../../../shared/components/select-order';
import { DisabledControlDirective, FormHandlerDirective } from '../../../../../shared/directives/form-directive';
import { UnsavedChangesBarComponent } from '../../../components/unsaved-changes-bar';
import { SettingsFeedbackService } from '../../../services/settings-feedback.service';

interface UpdateMediaForm {
  historyLimit: FormControl<number>;
  paused: FormControl<boolean>;
  prefAudioLang: FormControl<boolean>;
  prefAudioLangList: FormControl<string[]>;
  prefSubtitleLang: FormControl<boolean>;
  prefSubtitleLangList: FormControl<string[]>;
}

@Component({
  standalone: true,
  selector: 'app-media-settings',
  templateUrl: './media-settings.component.html',
  styleUrls: ['./media-settings.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, Slider, DisabledControlDirective, Toggle,
    SelectOrderComponent, UnsavedChangesBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MediaSettingsComponent {
  private readonly defaultLanguageList = ['default'];

  private readonly settingsFeedback = inject(SettingsFeedbackService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });
  readonly updateMediaForm = new FormGroup<UpdateMediaForm>({
    historyLimit: new FormControl(90, { nonNullable: true }),
    paused: new FormControl(false, { nonNullable: true }),
    prefAudioLang: new FormControl(false, { nonNullable: true }),
    prefAudioLangList: new FormControl(this.defaultLanguageList, { nonNullable: true }),
    prefSubtitleLang: new FormControl(false, { nonNullable: true }),
    prefSubtitleLangList: new FormControl(this.defaultLanguageList, { nonNullable: true })
  });
  readonly languageList = signal<LanguageOptionDto[]>([]);
  readonly hasUnsavedChanges = signal(false);
  readonly saving = signal(false);
  private initValue: typeof this.updateMediaForm.value = {};

  constructor() {
    this.patchForm();
    this.translocoService.selectTranslation('languages').pipe(first(), map(t => {
      const options: LanguageOptionDto[] = Object.keys(t).map(key => ({ label: t[key], value: key }));
      return [...options,
        { label: this.translocoService.translate('users.mediaSettings.defaultLanguage'), value: 'default' }];
    })).subscribe(options => this.languageList.set(options));
  }

  private patchForm(): void {
    const user = this.currentUser();
    if (user?.settings) {
      const { history, player } = user.settings;
      this.updateMediaForm.patchValue({
        historyLimit: history.limit || 90,
        paused: history.paused || false,
        prefAudioLang: player.prefAudioLang || false,
        prefAudioLangList: player.prefAudioLangList || this.defaultLanguageList,
        prefSubtitleLang: player.prefSubtitleLang || false,
        prefSubtitleLangList: player.prefSubtitleLangList || this.defaultLanguageList
      });
    } else {
      const player = readLocalPlayerSettings()?.player;
      this.updateMediaForm.patchValue({
        prefAudioLang: player?.prefAudioLang || false,
        prefAudioLangList: player?.prefAudioLangList || this.defaultLanguageList,
        prefSubtitleLang: player?.prefSubtitleLang || false,
        prefSubtitleLangList: player?.prefSubtitleLangList || this.defaultLanguageList
      });
    }
    this.trackChanges();
  }

  private trackChanges(): void {
    this.initValue = { ...this.updateMediaForm.value };
    detectFormChange(this.updateMediaForm, this.initValue,
      () => this.hasUnsavedChanges.set(false),
      () => this.hasUnsavedChanges.set(true)
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  resetMediaUpdate(): void {
    this.updateMediaForm.reset(this.initValue);
    this.trackChanges();
  }

  onUpdateMediaFormSubmit(): void {
    if (this.updateMediaForm.invalid || this.saving()) return;
    const formValue = this.updateMediaForm.getRawValue();
    const player = {
      prefAudioLang: formValue.prefAudioLang,
      prefAudioLangList: formValue.prefAudioLangList,
      prefSubtitleLang: formValue.prefSubtitleLang,
      prefSubtitleLangList: formValue.prefSubtitleLangList
    };
    const user = this.currentUser();
    if (!user) {
      const localSettings = readLocalPlayerSettings();
      writeLocalPlayerSettings({ ...localSettings, player: { ...localSettings?.player, ...player } });
      this.trackChanges();
      this.settingsFeedback.saved();
      return;
    }
    this.saving.set(true);
    this.updateMediaForm.disable({ emitEvent: false });
    this.usersService.updateSettings(user._id, {
      history: { limit: formValue.historyLimit, paused: formValue.paused },
      player
    }).pipe(
      finalize(() => {
        this.saving.set(false);
        this.updateMediaForm.enable({ emitEvent: false });
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(settings => {
      this.authService.currentUser = { ...user, settings };
      this.trackChanges();
      this.settingsFeedback.saved();
    });
  }
}
