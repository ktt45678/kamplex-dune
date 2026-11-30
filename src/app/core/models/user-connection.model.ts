import { UserConnectionStatus } from '../enums';

export type UserConnectionProvider = 'anilist' | 'myanimelist' | 'simkl' | 'discord';

export interface UserConnectionProviderInfo {
  provider: UserConnectionProvider;
  enabled: boolean;
  sync: boolean;
}

export interface UserConnectionPublic {
  _id: string;
  provider: UserConnectionProvider;
  providerUserId: string;
  username: string;
  avatarUrl?: string;
}

export interface UserConnectionSync {
  enabled: boolean;
  rewatches: boolean;
  removals: boolean;
}

export interface UserConnection extends UserConnectionPublic {
  status: UserConnectionStatus;
  showOnProfile: boolean;
  sync?: UserConnectionSync;
  lastSyncAt?: string;
  lastError?: string;
  expiresAt?: string;
  createdAt: string;
}
