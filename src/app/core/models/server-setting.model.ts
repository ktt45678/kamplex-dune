import type { User } from './user.model';

export interface ExternalStorageSummary {
  _id: string;
  name: string;
  kind: number;
  folderId?: string;
  folderName?: string;
  publicUrl?: string;
  secondPublicUrl?: string;
  totalFiles?: number;
}

export interface EncodingSetting {
  quality: number;
  crf?: number;
  h265Crf?: number;
  cq?: number;
  maxrate?: number;
  bufsize?: number;
  useLowerRate?: boolean;
}

export interface ServerSetting {
  _id: string;
  owner: Pick<User, '_id' | 'username' | 'nickname' | 'createdAt' | 'lastActiveAt'>;
  mediaSourceStorages: ExternalStorageSummary[];
  linkedMediaSourceStorages: ExternalStorageSummary[];
  defaultVideoCodecs: number;
  audioParams?: string;
  audioSpeedParams?: string;
  audioSurroundParams?: string;
  videoH264Params?: string;
  videoH265Params?: string;
  videoVP9Params?: string;
  videoAV1Params?: string;
  videoQualityList?: number[];
  videoNextGenQualityList?: number[];
  videoEncodingSettings?: EncodingSetting[];
}
