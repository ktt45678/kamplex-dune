import { StorageKey } from '../enums';
import type { LocalPlayerSettings } from '../interfaces/video-player';

export function readLocalPlayerSettings(): LocalPlayerSettings | null {
  try {
    const value = localStorage.getItem(StorageKey.LOCAL_PLAYER_SETTINGS);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function writeLocalPlayerSettings(settings: LocalPlayerSettings): LocalPlayerSettings {
  localStorage.setItem(StorageKey.LOCAL_PLAYER_SETTINGS, JSON.stringify(settings));
  return settings;
}
