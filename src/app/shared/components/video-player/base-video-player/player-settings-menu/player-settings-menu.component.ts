import { ChangeDetectionStrategy, Component, OnInit, input, signal } from '@angular/core';
import { NgClass, NgStyle } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputSwitchModule } from 'primeng/inputswitch';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TooltipModule } from 'primeng/tooltip';
import { TranslocoTranslateFn } from '@jsverse/transloco';
import { patchState } from '@ngrx/signals';
import { DeepSignal } from '@ngrx/signals';
import { AudioTrack, VideoQuality } from 'vidstack';
import { MediaPlayerElement } from 'vidstack/elements';

import { DropdownOptionDto } from '../../../../../core/dto/media';
import { SubtitleOptions } from '../../../../../core/dto/users';
import { ColorPickerData } from '../../../../../core/interfaces/options';
import { SelectOption } from '../../../../../core/interfaces/primeng';
import { AudioCodec, FontFamily, FontWeight, TextEdgeStyle } from '../../../../../core/enums';
import { getFontFamily, getTextEdgeStyle, prepareColor, scaleFontWeight, track_Id } from '../../../../../core/utils';
import type { KPSubtitleTrack, PlayerSettings, PlayerStore, PlayerSupports, SubtitleStore } from '../../interfaces';
import { VideoPlayerStore } from '../../video-player.store';
import { QualityLabelPipe } from '../../pipes/quality-label.pipe';
import { SplitPipe } from '../../../../pipes/string-pipe/split/split.pipe';
import { SlideMenuItemButton } from '../../../slide-menu/slide-menu-item-button/slide-menu-item-button';
import { SlideMenuItemRadio } from '../../../slide-menu/slide-menu-item-radio/slide-menu-item-radio';
import { SlideMenuItem } from '../../../slide-menu/slide-menu-item/slide-menu-item';
import { SlideMenuItemCheckbox } from '../../../slide-menu/slide-menu-item-checkbox/slide-menu-item-checkbox';
import { SlideMenuOverlay } from '../../../slide-menu/slide-menu-overlay/slide-menu-overlay';
import { SlideMenuTriggerDirective } from '../../../slide-menu/slide-menu-trigger/slide-menu-trigger';
import { SubtitleOptionRangeMenuComponent } from '../subtitle-option-range-menu/subtitle-option-range-menu.component';
import { SubtitleOptionColorMenuComponent } from '../subtitle-option-color-menu/subtitle-option-color-menu.component';

@Component({
  selector: 'app-player-settings-menu',
  standalone: true,
  templateUrl: './player-settings-menu.component.html',
  styleUrl: './player-settings-menu.component.scss',
  imports: [NgClass, FormsModule, InputSwitchModule, SelectButtonModule, TooltipModule, SlideMenuOverlay, SlideMenuItemCheckbox, SlideMenuItem, SlideMenuItemRadio, SlideMenuItemButton, SlideMenuTriggerDirective, SubtitleOptionRangeMenuComponent, SubtitleOptionColorMenuComponent, SplitPipe, QualityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlayerSettingsMenuComponent implements OnInit {
  track_Id = track_Id;
  t = input.required<TranslocoTranslateFn>();
  player = input<MediaPlayerElement | null>(null);
  canReqNext = input<boolean>(false);

  playerSettings: DeepSignal<PlayerSettings>;
  playerSupports: DeepSignal<PlayerSupports>;
  playerStore: DeepSignal<PlayerStore>;
  subtitleStore: DeepSignal<SubtitleStore>;

  audioGainOptions = [
    { label: '100%', value: 1 },
    { label: '200%', value: 2 }
  ];
  audioCodecOptions = signal<SelectOption[]>([]);
  audioChannelOptions = signal<SelectOption[]>([]);
  subtitleColorOptions: ColorPickerData[] = [];
  subtitleFontFamilyOptions: DropdownOptionDto[] = [];
  subtitleFontWeightOptions: DropdownOptionDto[] = [];
  subtitleTextEdgeOptions: DropdownOptionDto[] = [];

  constructor(private videoPlayerStore: VideoPlayerStore) {
    this.playerSettings = this.videoPlayerStore.settingsState;
    this.playerSupports = this.videoPlayerStore.supportsState;
    this.playerStore = this.videoPlayerStore.storeState;
    this.subtitleStore = this.videoPlayerStore.subtitleStoreState;
  }

  ngOnInit(): void {
    this.audioCodecOptions.set([
      { label: this.t()('player.audioCodecOptions.off'), value: 1 },
      { label: this.t()('player.audioCodecOptions.auto'), value: 2 },
      { label: this.t()('player.audioCodecOptions.aac'), value: 3 },
      { label: this.t()('player.audioCodecOptions.opus'), value: 4 }
    ]);
    this.audioChannelOptions.set([
      { label: this.t()('player.audioChannelOptions.off'), value: 1 },
      { label: this.t()('player.audioChannelOptions.auto'), value: 2 },
      { label: this.t()('player.audioChannelOptions.stereo'), value: 3 },
      { label: this.t()('player.audioChannelOptions.surround'), value: 4 }
    ]);
    this.subtitleColorOptions = [
      { label: this.t()('player.subtitleColorOptions.black'), value: '#000000' },
      { label: this.t()('player.subtitleColorOptions.green'), value: '#16a34a' },
      { label: this.t()('player.subtitleColorOptions.yellow'), value: '#facc15' },
      { label: this.t()('player.subtitleColorOptions.red'), value: '#dc2626' },
      { label: this.t()('player.subtitleColorOptions.gray'), value: '#6b7280' },
      { label: this.t()('player.subtitleColorOptions.white'), value: '#ffffff' }
    ];
    this.subtitleFontFamilyOptions = [
      { label: this.t()('media.subtitleFonts.default'), value: null },
      { label: this.t()('media.subtitleFonts.arialSansSerif'), value: FontFamily.ARIAL_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.robotoSansSerif'), value: FontFamily.ROBOTO_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.helveticaSansSerif'), value: FontFamily.HELVETICA_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.verdanaSansSerif'), value: FontFamily.VERDANA_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.proportionalSansSerif'), value: FontFamily.PROPORTIONAL_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.monospaceSansSerif'), value: FontFamily.MONOSPACE_SANS_SERIF },
      { label: this.t()('media.subtitleFonts.proportionalSerif'), value: FontFamily.PROPORTIONAL_SERIF },
      { label: this.t()('media.subtitleFonts.monospaceSerif'), value: FontFamily.MONOSPACE_SERIF }
    ];
    this.subtitleFontWeightOptions = [
      { label: this.t()('media.subtitleFontWeights.default'), value: null },
      { label: this.t()('media.subtitleFontWeights.normal'), value: FontWeight.NORMAL },
      { label: this.t()('media.subtitleFontWeights.bold'), value: FontWeight.BOLD },
      { label: this.t()('media.subtitleFontWeights.extraBold'), value: FontWeight.EXTRA_BOLD }
    ];
    this.subtitleTextEdgeOptions = [
      { label: this.t()('media.textEdgeStyles.default'), value: null },
      { label: this.t()('media.textEdgeStyles.none'), value: TextEdgeStyle.NONE },
      { label: this.t()('media.textEdgeStyles.outline'), value: TextEdgeStyle.OUTLINE },
      { label: this.t()('media.textEdgeStyles.raised'), value: TextEdgeStyle.RAISED },
      { label: this.t()('media.textEdgeStyles.depressed'), value: TextEdgeStyle.DEPRESSED },
      { label: this.t()('media.textEdgeStyles.uniform'), value: TextEdgeStyle.UNIFORM },
      { label: this.t()('media.textEdgeStyles.dropshadow'), value: TextEdgeStyle.DROPSHADOW }
    ];
  }

  toggleAutoNext(value: boolean): void {
    patchState(this.videoPlayerStore.settingsState, { autoNext: value });
  }

  setPlaybackSpeed(speed: number = 1): void {
    const player = this.player();
    if (!player) return;
    player.playbackRate = speed;
    patchState(this.videoPlayerStore.settingsState, { activeSpeedValue: speed });
  }

  setAudioGain(gain: number = 1): void {
    const player = this.player();
    if (!player) return;
    if ((player.state.audioGain === gain) || (!player.state.audioGain && gain === 1)) return;
    player.setAudioGain(gain);
    patchState(this.videoPlayerStore.settingsState, { audioGain: gain });
  }

  setAudioCodecOption(option: number = 2): void {
    patchState(this.videoPlayerStore.settingsState, { audioCodecOption: option });
  }

  setAudioChannelOption(option: number = 2): void {
    patchState(this.videoPlayerStore.settingsState, { audioChannelOption: option });
  }

  changeAudioTrack(index: number): void {
    const player = this.player();
    if (!player || player.audioTracks.readonly) return;
    const audioTrack = player.audioTracks[index];
    if (!audioTrack) return;
    audioTrack.selected = true;
    const audioTrackCodec = Number(audioTrack.label.split(' - ')[2]) || 1;
    const isSurroundAudio = [AudioCodec.AAC_SURROUND, AudioCodec.OPUS_SURROUND].includes(audioTrackCodec);
    patchState(this.videoPlayerStore.settingsState, {
      activeAudioLang: audioTrack.language,
      activeAudioCodec: audioTrackCodec,
      isSurroundAudio,
      initAudioValue: audioTrackCodec,
      initAudioSurround: isSurroundAudio
    });
  }

  changeVideoQuality(height: number): void {
    const player = this.player();
    if (!player || !this.playerStore.canSetQuality()) return;
    if (height === 0) {
      player.qualities.autoSelect();
      patchState(this.videoPlayerStore.settingsState, { activeQualityValue: 0 });
    } else {
      const quality = this.playerStore.qualities().find((q: VideoQuality) => q.height === height);
      if (!quality)
        return player.qualities.autoSelect();
      quality.selected = true;
      patchState(this.videoPlayerStore.settingsState, { activeQualityValue: quality.height });
    }
  }

  changeVideoQualityById(id: string | null): void {
    const player = this.player();
    if (!player || !this.playerStore.canSetQuality()) return;
    if (id === null) {
      player.qualities.autoSelect();
      patchState(this.videoPlayerStore.settingsState, { activeQualityValue: 0 });
    } else {
      const quality = this.playerStore.qualities().find((q: VideoQuality) => q.id === id);
      if (!quality)
        return player.qualities.autoSelect();
      quality.selected = true;
      patchState(this.videoPlayerStore.settingsState, { activeQualityValue: quality.height });
    }
  }

  setPlayerTrack(lang: string | null): void {
    const player = this.player();
    if (!player) return;
    if (this.playerSettings.showSubtitle() && player.textTracks.selected) {
      player.textTracks.selected.mode = 'disabled';
      patchState(this.videoPlayerStore.settingsState, { showSubtitle: false });
    }
    if (lang !== null) {
      const nextTrack = this.playerSettings.subtitleTracks().find((t: KPSubtitleTrack) => t.lang === lang);
      if (nextTrack) {
        player.textTracks.getById(nextTrack._id)!.mode = 'showing';
        patchState(this.videoPlayerStore.settingsState, { activeTrackValue: lang, showSubtitle: true });
      } else {
        patchState(this.videoPlayerStore.settingsState, { showSubtitle: false });
      }
    } else {
      patchState(this.videoPlayerStore.settingsState, { showSubtitle: false });
    }
  }

  audioLanguage(audioTrack: AudioTrack): string {
    return this.t()('languages.' + audioTrack.language);
  }

  updateSubtitleOption<K extends keyof SubtitleOptions>(key: K, value: SubtitleOptions[K]): void {
    const subtitleOptions = {
      ...this.subtitleStore.options(),
      [key]: value
    };
    patchState(this.videoPlayerStore.subtitleStoreState, { options: subtitleOptions, dirty: true });
    patchState(this.videoPlayerStore.settingsState, { subtitleStyles: this.createSubtitleStyles(subtitleOptions) });
  }

  updateSubtitleColorOption(key: 'textColor' | 'bgColor' | 'winColor', value: string | null): void {
    this.updateSubtitleOption(key, value ? parseInt(value.substring(1), 16) : null);
  }

  updateSubtitleFontFamily(value: string | number | null): void {
    this.updateSubtitleOption('fontFamily', typeof value === 'string' ? value : null);
  }

  updateSubtitleNumberOption(key: 'fontWeight' | 'textEdge', value: string | number | null): void {
    this.updateSubtitleOption(key, typeof value === 'number' ? value : null);
  }

  subtitleColorValue(value?: number | null): string | null {
    return this.toHexColor(value);
  }

  subtitleOptionLabel(key: keyof SubtitleOptions): string {
    const options = this.subtitleStore.options();
    switch (key) {
      case 'fontSize':
        return `${options.fontSize || 100}%`;
      case 'fontFamily':
        return this.subtitleFontFamilyOptions.find(option => option.value === options.fontFamily)?.label.toString() ||
          this.t()('media.subtitleFonts.default');
      case 'fontWeight':
        return this.subtitleFontWeightOptions.find(option => option.value === options.fontWeight)?.label.toString() ||
          this.t()('media.subtitleFontWeights.default');
      case 'textColor':
        return this.subtitleColorLabel(options.textColor);
      case 'textAlpha':
        return `${options.textAlpha ?? 100}%`;
      case 'textEdge':
        return this.subtitleTextEdgeOptions.find(option => option.value === options.textEdge)?.label.toString() ||
          this.t()('media.textEdgeStyles.default');
      case 'bgColor':
        return this.subtitleColorLabel(options.bgColor);
      case 'bgAlpha':
        return `${options.bgAlpha ?? 100}%`;
      case 'winColor':
        return this.subtitleColorLabel(options.winColor);
      case 'winAlpha':
        return `${options.winAlpha ?? 100}%`;
      default:
        return '';
    }
  }

  private subtitleColorLabel(value?: number | null): string {
    const color = this.toHexColor(value);
    if (!color)
      return this.t()('player.subtitleColorOptions.default');
    return this.subtitleColorOptions.find(option => option.value.toLowerCase() === color.toLowerCase())?.label || color;
  }

  private createSubtitleStyles(settings: SubtitleOptions): NgStyle['ngStyle'] {
    return {
      'font-family': getFontFamily(settings.fontFamily),
      '--cue-font-size-scale': (settings.fontSize || 100) / 100,
      '--cue-color': prepareColor(this.toHexColor(settings.textColor), settings.textAlpha),
      '--cue-font-weight': scaleFontWeight(settings.fontWeight),
      '--cue-text-shadow': getTextEdgeStyle(settings.textEdge),
      '--cue-bg-color': prepareColor(this.toHexColor(settings.bgColor), settings.bgAlpha, 'transparent'),
      '--cue-window-color': prepareColor(this.toHexColor(settings.winColor), settings.winAlpha, 'transparent')
    };
  }

  private toHexColor(value?: number | null): string | null {
    return value != undefined ? '#' + value.toString(16).padStart(6, '0') : null;
  }
}
