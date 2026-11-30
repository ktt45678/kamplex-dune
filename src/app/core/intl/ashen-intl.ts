import { TranslocoService } from '@jsverse/transloco';
import { SnIntlOverrides, snIntlLocaleCalendar } from 'ashen-ui/core';

export function ashenIntl(translocoService: TranslocoService): SnIntlOverrides {
  const lang = translocoService.getActiveLang();
  const t = (key: string, params?: Record<string, unknown>) => translocoService.translate('ui.' + key, params, lang);
  const close = t('close');
  return {
    common: { close, next: t('next'), previous: t('previous'), loading: t('loading'), emptyMessage: t('emptyMessage') },
    select: {
      placeholder: t('selectPlaceholder'),
      clear: t('selectClear'),
      more: (count: number) => t('selectMore', { count }),
      summary: (labels: string[]) => labels.length === 1 ? labels[0] : t('selectSummary', { count: labels.length })
    },
    listbox: { label: t('listboxAriaLabel') },
    chip: { remove: (label: string) => t('chipRemoveAriaLabel', { label }) },
    dialog: { close },
    drawer: { close },
    confirm: { header: t('confirmHeader'), accept: t('confirmAccept'), reject: t('confirmReject') },
    message: { close: t('messageCloseAriaLabel') },
    toast: { close: t('toastCloseAriaLabel') },
    inputTags: { addTag: t('addTagAriaLabel') },
    table: { selectAll: t('tableSelectAllAriaLabel'), selectRow: t('tableSelectRowAriaLabel'), expandRow: t('tableExpandRowAriaLabel') },
    paginator: {
      label: t('paginatorAriaLabel'),
      first: t('paginatorFirstAriaLabel'),
      previous: t('paginatorPreviousAriaLabel'),
      next: t('paginatorNextAriaLabel'),
      last: t('paginatorLastAriaLabel'),
      jump: t('paginatorJump'),
      rowsPerPage: t('paginatorRowsPerPage'),
      page: (page: number) => t('paginatorPageAriaLabel', { page }),
      report: (first: number, last: number, total: number) => t('paginatorReport', { first, last, total })
    },
    panel: { expand: t('expand'), collapse: t('collapse') },
    carousel: {
      label: t('carouselAriaLabel'),
      previous: t('carouselPreviousAriaLabel'),
      next: t('carouselNextAriaLabel'),
      slide: (index: number, total: number) => t('carouselSlideAriaLabel', { index, total }),
      goto: (index: number) => t('carouselGotoAriaLabel', { index })
    },
    avatar: { more: (count: number) => t('avatarMore', { count }) },
    datePicker: {
      ...snIntlLocaleCalendar(lang),
      placeholder: t('datePickerPlaceholder'),
      label: t('datePickerAriaLabel'),
      previous: t('previous'),
      next: t('next'),
      chooseMonth: t('datePickerChooseMonth'),
      chooseYear: t('datePickerChooseYear')
    },
    colorPicker: {
      open: t('colorPickerOpenAriaLabel'),
      area: t('colorAreaAriaLabel'),
      areaValueText: (saturation: number, brightness: number) => t('colorAreaAriaValueText', { saturation, brightness }),
      sliderHue: t('colorHue'),
      sliderAlpha: t('colorAlpha'),
      sliderBrightness: t('colorBrightness'),
      sliderSaturation: t('colorSaturation'),
      eyeDropper: t('colorEyeDropper'),
      inputHex: t('colorHex'),
      inputRed: t('colorRed'),
      inputGreen: t('colorGreen'),
      inputBlue: t('colorBlue')
    }
  };
}
