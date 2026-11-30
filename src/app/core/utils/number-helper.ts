export function toHexColor(value?: number | null): string | null {
  return value == null ? null : '#' + value.toString(16).padStart(6, '0');
}
