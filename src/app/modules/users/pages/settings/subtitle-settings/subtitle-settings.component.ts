import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { Slider } from 'ashen-ui/slider';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { debounceTime, finalize, map, startWith } from 'rxjs';

import { DropdownOptionDto } from '../../../../../core/dto/media';
import { SubtitleOptions } from '../../../../../core/dto/users';
import { FontFamily, FontWeight, TextEdgeStyle } from '../../../../../core/enums';
import { AuthService, UsersService } from '../../../../../core/services';
import {
  detectFormChange, getFontFamily, getTextEdgeStyle, prepareColor, readLocalPlayerSettings, scaleFontSize,
  scaleFontWeight, toHexColor, writeLocalPlayerSettings
} from '../../../../../core/utils';
import { ColorPickerComponent } from '../../../../../shared/components/color-picker';
import { DisabledControlDirective, FormHandlerDirective } from '../../../../../shared/directives/form-directive';
import { UnsavedChangesBarComponent } from '../../../components/unsaved-changes-bar';
import { SettingsFeedbackService } from '../../../services/settings-feedback.service';

interface UpdateSubtitleForm {
  fontSize: FormControl<number>;
  fontFamily: FormControl<string | null>;
  fontWeight: FormControl<number | null>;
  textColor: FormControl<string | null>;
  textAlpha: FormControl<number>;
  textEdge: FormControl<number | null>;
  bgColor: FormControl<string | null>;
  bgAlpha: FormControl<number>;
  winColor: FormControl<string | null>;
  winAlpha: FormControl<number>;
}

@Component({
  standalone: true,
  selector: 'app-subtitle-settings',
  templateUrl: './subtitle-settings.component.html',
  styleUrls: ['./subtitle-settings.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, Slider, DisabledControlDirective, Select,
    ListOption, ColorPickerComponent, UnsavedChangesBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubtitleSettingsComponent {
  private readonly settingsFeedback = inject(SettingsFeedbackService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });
  readonly updateSubtitleForm = new FormGroup<UpdateSubtitleForm>({
    fontSize: new FormControl(100, { nonNullable: true }),
    fontFamily: new FormControl(null),
    fontWeight: new FormControl(null),
    textColor: new FormControl(null),
    textAlpha: new FormControl(100, { nonNullable: true }),
    textEdge: new FormControl(null),
    bgColor: new FormControl(null),
    bgAlpha: new FormControl(100, { nonNullable: true }),
    winColor: new FormControl(null),
    winAlpha: new FormControl(100, { nonNullable: true })
  });
  readonly hasUnsavedChanges = signal(false);
  readonly saving = signal(false);
  readonly fontFamilyList = this.createFontFamilyList();
  readonly fontWeightList = this.createFontWeightList();
  readonly textEdgeStyleList = this.createTextEdgeStyleList();

  private readonly formValue = toSignal(this.updateSubtitleForm.valueChanges.pipe(
    startWith(null),
    debounceTime(150),
    map(() => this.updateSubtitleForm.getRawValue())
  ), { initialValue: this.updateSubtitleForm.getRawValue() });

  readonly previewStyles = computed(() => {
    const value = this.formValue();
    return {
      'font-family': getFontFamily(value.fontFamily),
      'font-size': scaleFontSize(32, value.fontSize),
      'color': prepareColor(value.textColor, value.textAlpha),
      '--subtitle-font-weight': scaleFontWeight(value.fontWeight),
      '--subtitle-text-edge-style': getTextEdgeStyle(value.textEdge),
      '--subtitle-background-color': prepareColor(value.bgColor, value.bgAlpha, 'transparent'),
      '--subtitle-window-color': prepareColor(value.winColor, value.winAlpha, 'transparent')
    };
  });

  private initValue: typeof this.updateSubtitleForm.value = {};

  constructor() {
    const user = this.currentUser();
    this.patchForm(user ? user.settings?.subtitle : readLocalPlayerSettings()?.subtitle);
  }

  private patchForm(settings?: SubtitleOptions | null): void {
    this.updateSubtitleForm.patchValue({
      fontSize: settings?.fontSize || 100,
      fontFamily: settings?.fontFamily || null,
      fontWeight: settings?.fontWeight || null,
      textColor: toHexColor(settings?.textColor),
      textAlpha: settings?.textAlpha ?? 100,
      textEdge: settings?.textEdge || null,
      bgColor: toHexColor(settings?.bgColor),
      bgAlpha: settings?.bgAlpha ?? 100,
      winColor: toHexColor(settings?.winColor),
      winAlpha: settings?.winAlpha ?? 100
    });
    this.trackChanges();
  }

  private trackChanges(): void {
    this.initValue = { ...this.updateSubtitleForm.value };
    detectFormChange(this.updateSubtitleForm, this.initValue,
      () => this.hasUnsavedChanges.set(false),
      () => this.hasUnsavedChanges.set(true)
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  resetSubtitleUpdate(): void {
    this.updateSubtitleForm.reset(this.initValue);
    this.trackChanges();
  }

  onUpdateSubtitleFormSubmit(): void {
    if (this.updateSubtitleForm.invalid || this.saving()) return;
    const formValue = this.updateSubtitleForm.getRawValue();
    const subtitle: SubtitleOptions = {
      fontSize: formValue.fontSize,
      fontFamily: formValue.fontFamily,
      fontWeight: formValue.fontWeight,
      textColor: this.fromHexColor(formValue.textColor),
      textAlpha: formValue.textAlpha ?? null,
      textEdge: formValue.textEdge ?? null,
      bgColor: this.fromHexColor(formValue.bgColor),
      bgAlpha: formValue.bgAlpha ?? null,
      winColor: this.fromHexColor(formValue.winColor),
      winAlpha: formValue.winAlpha ?? null
    };
    const user = this.currentUser();
    if (!user) {
      const localSettings = readLocalPlayerSettings();
      writeLocalPlayerSettings({ ...localSettings, subtitle: { ...localSettings?.subtitle, ...subtitle } });
      this.trackChanges();
      this.settingsFeedback.saved();
      return;
    }
    this.saving.set(true);
    this.updateSubtitleForm.disable({ emitEvent: false });
    this.usersService.updateSettings(user._id, { subtitle }).pipe(
      finalize(() => {
        this.saving.set(false);
        this.updateSubtitleForm.enable({ emitEvent: false });
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(settings => {
      this.authService.currentUser = { ...user, settings };
      this.trackChanges();
      this.settingsFeedback.saved();
    });
  }

  private createFontFamilyList(): DropdownOptionDto[] {
    const t = (key: string) => this.translocoService.translate(`media.subtitleFonts.${key}`);
    return [
      { label: t('default'), value: null },
      { label: t('arialSansSerif'), value: FontFamily.ARIAL_SANS_SERIF },
      { label: t('robotoSansSerif'), value: FontFamily.ROBOTO_SANS_SERIF },
      { label: t('helveticaSansSerif'), value: FontFamily.HELVETICA_SANS_SERIF },
      { label: t('verdanaSansSerif'), value: FontFamily.VERDANA_SANS_SERIF },
      { label: t('proportionalSansSerif'), value: FontFamily.PROPORTIONAL_SANS_SERIF },
      { label: t('monospaceSansSerif'), value: FontFamily.MONOSPACE_SANS_SERIF },
      { label: t('proportionalSerif'), value: FontFamily.PROPORTIONAL_SERIF },
      { label: t('monospaceSerif'), value: FontFamily.MONOSPACE_SERIF }
    ];
  }

  private createFontWeightList(): DropdownOptionDto[] {
    const t = (key: string) => this.translocoService.translate(`media.subtitleFontWeights.${key}`);
    return [
      { label: t('default'), value: null },
      { label: t('normal'), value: FontWeight.NORMAL },
      { label: t('bold'), value: FontWeight.BOLD },
      { label: t('extraBold'), value: FontWeight.EXTRA_BOLD }
    ];
  }

  private createTextEdgeStyleList(): DropdownOptionDto[] {
    const t = (key: string) => this.translocoService.translate(`media.textEdgeStyles.${key}`);
    return [
      { label: t('default'), value: null },
      { label: t('none'), value: TextEdgeStyle.NONE },
      { label: t('outline'), value: TextEdgeStyle.OUTLINE },
      { label: t('raised'), value: TextEdgeStyle.RAISED },
      { label: t('depressed'), value: TextEdgeStyle.DEPRESSED },
      { label: t('uniform'), value: TextEdgeStyle.UNIFORM },
      { label: t('dropshadow'), value: TextEdgeStyle.DROPSHADOW }
    ];
  }

  private fromHexColor(value?: string | null): number | null {
    return value ? parseInt(value.substring(1), 16) : null;
  }
}
