import type { ImageFile } from './image-file.model';
import type { Role } from './role.model'

export interface User {
  _id: string;
  username: string;
  nickname?: string;
  roles: Role[];
  banned: boolean;
  owner?: boolean;
  lastActiveAt: string;
  createdAt: string;
  avatarUrl?: string;
  thumbnailAvatarUrl?: string;
  avatar?: ImageFile;
}
