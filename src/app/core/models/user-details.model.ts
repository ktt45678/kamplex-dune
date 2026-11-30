import type { ImageFile } from './image-file.model';
import type { ShortDate } from './short-date.model';
import type { User } from './user.model';
import type { UserSettings } from './user-settings.model';

export interface UserDetails extends User {
  email?: string;
  birthdate?: ShortDate | null;
  about?: string;
  settings?: UserSettings;
  verified?: boolean;
  granted?: number[];
  bannerUrl?: string;
  thumbnailBannerUrl?: string;
  banner?: ImageFile;
  stats?: UserStats;
}

export interface UserStats {
  watchSeconds: number;
  titlesWatched: number;
}
