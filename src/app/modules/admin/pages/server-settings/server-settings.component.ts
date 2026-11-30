import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, WritableSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { Checkbox } from 'ashen-ui/checkbox';
import { DialogService } from 'ashen-ui/dialog';
import { InputTags } from 'ashen-ui/input-tags';
import { InputText } from 'ashen-ui/input-text';
import { ListOption } from 'ashen-ui/listbox';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Select } from 'ashen-ui/select';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { ToastService } from 'ashen-ui/toast';
import { Tooltip } from 'ashen-ui/tooltip';
import { map, switchMap, take } from 'rxjs';

import { UpdateServerSettingDto } from '../../../../core/dto/server-settings';
import { CloudStorage, VideoCodec } from '../../../../core/enums';
import { EncodingSetting, ExternalStorageSummary, ServerSetting, User } from '../../../../core/models';
import { AuthService, ExternalStoragesService, ServerSettingsService } from '../../../../core/services';
import { translocoEscape } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe';
import { OrderedPickerComponent, OrderedPickerOption } from '../../components/ordered-picker/ordered-picker.component';
import { UserPickerComponent } from '../../components/user-picker/user-picker.component';
import { StorageEditorComponent, StorageEditorData } from '../../dialogs/storage-editor/storage-editor.component';
import { withoutErrorToast } from '../../../../core/tokens';

type ParamKey = 'audioParams' | 'audioSpeedParams' | 'audioSurroundParams' | 'videoH264Params' | 'videoH265Params' | 'videoVP9Params' | 'videoAV1Params';
type QualityList = 'qualities' | 'nextGenQualities';
type SettingsTab = 'encoding' | 'storages' | 'ownership';

interface EncodingRowForm {
  quality: FormControl<number>;
  crf: FormControl<number | null>;
  h265Crf: FormControl<number | null>;
  cq: FormControl<number | null>;
  maxrate: FormControl<number | null>;
  bufsize: FormControl<number | null>;
  useLowerRate: FormControl<boolean>;
}

@Component({
  standalone: true,
  selector: 'app-server-settings',
  templateUrl: './server-settings.component.html',
  styleUrl: './server-settings.component.scss',
  imports: [NgTemplateOutlet, TranslocoDirective, ReactiveFormsModule, Button, Checkbox, InputText, InputTags, Select,
    ListOption, ProgressSpinner, TabNav, TabLink, RouterLink, Tooltip, ErrorStateComponent, UserAvatarComponent,
    UserPickerComponent, OrderedPickerComponent, DateAltPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServerSettingsComponent {
  readonly tabs: SettingsTab[] = ['encoding', 'storages', 'ownership'];
  readonly tabIcons: Record<SettingsTab, string> = { encoding: 'tune', storages: 'cloud', ownership: 'shield-person' };
  readonly codecs = [
    { bit: VideoCodec.H264, label: 'H.264' },
    { bit: VideoCodec.H265, label: 'H.265' },
    { bit: VideoCodec.VP9, label: 'VP9' },
    { bit: VideoCodec.AV1, label: 'AV1' }
  ];
  readonly qualityLists: QualityList[] = ['qualities', 'nextGenQualities'];
  readonly paramKeys: ParamKey[] = ['audioParams', 'audioSpeedParams', 'audioSurroundParams', 'videoH264Params',
    'videoH265Params', 'videoVP9Params', 'videoAV1Params'];
  readonly storageKinds: Record<number, string> = {
    [CloudStorage.CLOUDINARY]: 'Cloudinary',
    [CloudStorage.IMAGEKIT]: 'ImageKit',
    [CloudStorage.GOOGLE_DRIVE]: 'Google Drive',
    [CloudStorage.IMGUR]: 'Imgur',
    [CloudStorage.DROPBOX]: 'Dropbox',
    [CloudStorage.ONEDRIVE]: 'OneDrive',
    [CloudStorage.S3]: 'S3',
    [CloudStorage.FILER]: 'Filer'
  };
  private readonly editableStorages = new Set<number>([CloudStorage.S3, CloudStorage.FILER]);
  private readonly qualityRange = { min: 144, max: 4320 };

  private readonly settingsService = inject(ServerSettingsService);
  private readonly storagesService = inject(ExternalStoragesService);
  private readonly authService = inject(AuthService);
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly tab = toSignal(this.route.queryParamMap.pipe(map(params => this.readTab(params.get('tab')))), {
    initialValue: this.readTab(this.route.snapshot.queryParamMap.get('tab'))
  });
  readonly setting = rxResource({ stream: () => this.settingsService.findOne(withoutErrorToast()) });
  readonly storages = rxResource({ stream: () => this.storagesService.findAll(withoutErrorToast()) });
  readonly settingValue = computed(() => this.setting.hasValue() ? this.setting.value() : undefined);
  readonly storageRows = computed(() => (this.storages.hasValue() ? this.storages.value() : []).map(storage => ({
    ...storage,
    editable: this.editableStorages.has(storage.kind)
  })));
  readonly storageOptions = computed<OrderedPickerOption[]>(() => (this.storages.hasValue() ? this.storages.value() : []).map(storage => ({
    value: storage._id,
    label: storage.name,
    detail: this.storageKinds[storage.kind] ?? String(storage.kind)
  })));
  readonly savingEncoding = signal(false);
  readonly savingStorages = signal(false);
  readonly deletingStorage = signal<string | null>(null);

  readonly encodingForm = new FormGroup({
    codecs: new FormGroup(Object.fromEntries(this.codecs.map(c => [c.label,
      new FormControl(false, { nonNullable: true })]))),
    qualities: new FormControl<number[]>([], { nonNullable: true }),
    nextGenQualities: new FormControl<number[]>([], { nonNullable: true }),
    params: new FormGroup(Object.fromEntries(this.paramKeys.map(key => [key,
      new FormControl('', { nonNullable: true })]))),
    rows: new FormArray<FormGroup<EncodingRowForm>>([])
  });
  // A new array on every change
  readonly qualityTags: Record<QualityList, WritableSignal<string[]>> = { qualities: signal([]),
    nextGenQualities: signal([]) };
  readonly rejectedQuality = signal<string | null>(null);
  readonly storageForm = new FormGroup({
    source: new FormControl<string[]>([], { nonNullable: true }),
    linked: new FormControl<string[]>([], { nonNullable: true })
  });
  // Qualities still free for a new per quality row
  readonly freeQualities = signal<number[]>([]);

  readonly transferOpen = signal(false);
  readonly newOwner = signal<User | null>(null);
  readonly transferring = signal(false);
  readonly transferForm = new FormGroup({
    understood: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    username: new FormControl('', { nonNullable: true })
  });
  private readonly transferValue = toSignal(this.transferForm.valueChanges.pipe(map(() => this.transferForm.getRawValue())),
    { initialValue: this.transferForm.getRawValue() });
  readonly transferReady = computed(() => {
    const owner = this.newOwner();
    const value = this.transferValue();
    return !!owner && value.understood && value.username.trim() === owner.username;
  });

  constructor() {
    // A form with unsaved edits keeps them when the other tab saves
    effect(() => {
      const setting = this.settingValue();
      setting && this.encodingForm.pristine && this.fillEncoding(setting);
      setting && this.storageForm.pristine && this.fillStorages(setting);
    });
    this.encodingForm.controls.rows.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.updateFreeQualities());
  }

  setQualities(list: QualityList, tags: string[]): void {
    const values: number[] = [];
    let rejected: string | null = null;
    for (const tag of tags) {
      const quality = Number(tag.trim().replace(/p$/i, ''));
      const valid = Number.isInteger(quality) && quality >= this.qualityRange.min && quality <= this.qualityRange.max;
      if (!valid) rejected = tag;
      else if (!values.includes(quality)) values.push(quality);
    }
    this.rejectedQuality.set(rejected);
    const control = this.encodingForm.controls[list];
    control.setValue(values);
    control.markAsDirty();
    this.qualityTags[list].set(values.map(String));
    this.updateFreeQualities();
  }

  addRow(quality: unknown): void {
    if (typeof quality !== 'number') return;
    const rows = this.encodingForm.controls.rows;
    rows.push(this.createRow({ quality }));
    rows.controls.sort((a, b) => b.controls.quality.value - a.controls.quality.value);
    rows.updateValueAndValidity();
    rows.markAsDirty();
  }

  removeRow(index: number): void {
    this.encodingForm.controls.rows.removeAt(index);
    this.encodingForm.controls.rows.markAsDirty();
  }

  saveEncoding(): void {
    const setting = this.settingValue();
    if (!setting || this.encodingForm.invalid || this.savingEncoding()) return;
    const value = this.encodingForm.getRawValue();
    const dto: UpdateServerSettingDto = {};
    const codecs = this.codecs.reduce((bits, c) => value.codecs[c.label] ? bits | c.bit : bits, 0);
    codecs !== setting.defaultVideoCodecs && (dto.defaultVideoCodecs = codecs);
    !this.sameList(value.qualities, setting.videoQualityList) && (dto.videoQualityList = value.qualities);
    !this.sameList(value.nextGenQualities, setting.videoNextGenQualityList) &&
      (dto.videoNextGenQualityList = value.nextGenQualities);
    for (const key of this.paramKeys) {
      const param = value.params[key].trim();
      // Empty field means no change
      if (param && param !== (setting[key] ?? ''))
        dto[key] = param;
    }
    const rows: EncodingSetting[] = value.rows.map(row => this.compact(row));
    if (JSON.stringify(rows) !== JSON.stringify((setting.videoEncodingSettings ??
      []).map(row => this.compact(row)))) dto.videoEncodingSettings = rows;
    this.save(dto, this.savingEncoding, this.encodingForm);
  }

  saveStorages(): void {
    const setting = this.settingValue();
    if (!setting || this.savingStorages()) return;
    const { source, linked } = this.storageForm.getRawValue();
    const dto: UpdateServerSettingDto = {};
    // Compare as ordered lists
    !this.sameList(source, setting.mediaSourceStorages.map(s => s._id)) && (dto.mediaSourceStorages = source);
    !this.sameList(linked, setting.linkedMediaSourceStorages.map(s => s._id)) &&
      (dto.linkedMediaSourceStorages = linked);
    this.save(dto, this.savingStorages, this.storageForm);
  }

  editStorage(storage?: ExternalStorageSummary): void {
    const data: StorageEditorData = { storage };
    this.dialogService.open(StorageEditorComponent,
      { data, width: '640px' }).afterClosed().pipe(take(1)).subscribe(saved => {
        if (!saved) return;
        this.toastService.show({
          severity: 'success',
          summary: this.translocoService.translate(storage ? 'admin.serverSettings.storageSaved' : 'admin.serverSettings.storageAdded')
        });
        this.storages.reload();
      });
  }

  deleteStorage(storage: ExternalStorageSummary): void {
    this.dialogService.confirm({
      header: this.translocoService.translate('admin.serverSettings.deleteStorageHeader'),
      message: this.translocoService.translate('admin.serverSettings.deleteStorageMessage', {
        name: translocoEscape(storage.name)
      }),
      icon: 'delete',
      severity: 'error'
    }).subscribe(accepted => {
      if (!accepted) return;
      this.deletingStorage.set(storage._id);
      this.storagesService.remove(storage._id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.toastService.show({
          severity: 'success',
          summary: this.translocoService.translate('admin.serverSettings.storageDeleted', { name: storage.name })
        });
        this.storages.reload();
        const { source, linked } = this.storageForm.getRawValue();
        this.storageForm.patchValue({
          source: source.filter(id => id !== storage._id),
          linked: linked.filter(id => id !== storage._id)
        });
        this.setting.reload();
      }).add(() => this.deletingStorage.set(null));
    });
  }

  openTransfer(): void {
    this.transferOpen.set(true);
  }

  cancelTransfer(): void {
    this.transferOpen.set(false);
    this.newOwner.set(null);
    this.transferForm.reset();
  }

  pickNewOwner(user: User | null): void {
    this.newOwner.set(user);
    this.transferForm.reset();
  }

  transferOwnership(): void {
    const user = this.newOwner();
    if (!user || !this.transferReady() || this.transferring()) return;
    this.dialogService.confirm({
      header: this.translocoService.translate('admin.serverSettings.transferHeader'),
      message: this.translocoService.translate('admin.serverSettings.transferMessage', {
        name: translocoEscape(user.nickname || user.username),
        username: translocoEscape(user.username)
      }),
      icon: 'swap_horiz',
      severity: 'error'
    }).subscribe(accepted => {
      if (!accepted) return;
      this.transferring.set(true);
      this.transferForm.disable();
      this.settingsService.update({ owner: user._id }).pipe(
        switchMap(() => this.authService.refreshToken()),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe({
        next: () => {
          this.toastService.show({
            severity: 'success',
            summary: this.translocoService.translate('admin.serverSettings.transferred', { name: user.username })
          });
          this.router.navigateByUrl('/admin');
        },
        error: () => {
          this.transferring.set(false);
          this.transferForm.enable();
        }
      });
    });
  }

  private readTab(value: string | null): SettingsTab {
    return this.tabs.find(tab => tab === value) ?? 'encoding';
  }

  private save(dto: UpdateServerSettingDto, saving: WritableSignal<boolean>, form: FormGroup): void {
    if (!Object.keys(dto).length) {
      this.toastService.show({
        severity: 'info',
        summary: this.translocoService.translate('admin.serverSettings.noChanges')
      });
      return;
    }
    saving.set(true);
    this.settingsService.update(dto).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.toastService.show({
        severity: 'success',
        summary: this.translocoService.translate('admin.serverSettings.saved')
      });
      form.markAsPristine();
      this.setting.reload();
    }).add(() => saving.set(false));
  }

  private fillEncoding(setting: ServerSetting): void {
    const form = this.encodingForm;
    form.controls.codecs.setValue(Object.fromEntries(this.codecs.map(c => [c.label,
      !!(setting.defaultVideoCodecs & c.bit)])));
    const lists: Record<QualityList, number[]> = {
      qualities: [...setting.videoQualityList ?? []],
      nextGenQualities: [...setting.videoNextGenQualityList ?? []]
    };
    for (const list of this.qualityLists) {
      form.controls[list].setValue(lists[list]);
      this.qualityTags[list].set(lists[list].map(String));
    }
    this.rejectedQuality.set(null);
    form.controls.params.setValue(Object.fromEntries(this.paramKeys.map(key => [key, setting[key] ?? ''])));
    form.controls.rows.clear({ emitEvent: false });
    [...setting.videoEncodingSettings ??
      []].sort((a, b) => b.quality - a.quality).forEach(row => form.controls.rows.push(this.createRow(row), {
        emitEvent: false
      }));
    form.markAsPristine();
    this.updateFreeQualities();
  }

  private fillStorages(setting: ServerSetting): void {
    this.storageForm.setValue({
      source: setting.mediaSourceStorages.map(s => s._id),
      linked: setting.linkedMediaSourceStorages.map(s => s._id)
    });
    this.storageForm.markAsPristine();
  }

  private createRow(row: Partial<EncodingSetting>): FormGroup<EncodingRowForm> {
    const number = (value: number | undefined, max: number) => new FormControl<number | null>(value ?? null,
      [Validators.min(0), Validators.max(max)]);
    return new FormGroup<EncodingRowForm>({
      quality: new FormControl(row.quality ?? 0, { nonNullable: true }),
      crf: number(row.crf, 51),
      h265Crf: number(row.h265Crf, 51),
      cq: number(row.cq, 63),
      maxrate: number(row.maxrate, 100000),
      bufsize: number(row.bufsize, 100000),
      useLowerRate: new FormControl(!!row.useLowerRate, { nonNullable: true })
    });
  }

  private updateFreeQualities(): void {
    const used = new Set(this.encodingForm.controls.rows.getRawValue().map(row => row.quality));
    const all = new Set([...this.encodingForm.controls.qualities.value,
      ...this.encodingForm.controls.nextGenQualities.value]);
    this.freeQualities.set([...all].filter(q => !used.has(q)).sort((a, b) => b - a));
  }

  private sameList<T>(a: readonly T[], b: readonly T[] | undefined): boolean {
    const right = b ?? [];
    return a.length === right.length && a.every((item, index) => item === right[index]);
  }

  private compact(row: Partial<Record<keyof EncodingSetting, number | boolean | null | undefined>>): EncodingSetting {
    const out: Record<string, number | boolean> = {};
    for (const key of ['quality', 'crf', 'h265Crf', 'cq', 'maxrate', 'bufsize', 'useLowerRate'] as const) {
      const value = row[key];
      if (value !== null && value !== undefined && value !== false) out[key] = value;
    }
    return out as unknown as EncodingSetting;
  }
}
