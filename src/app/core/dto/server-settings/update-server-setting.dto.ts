import type { EncodingSetting } from '../../models';

export interface UpdateServerSettingDto {
  owner?: string;
  mediaSourceStorages?: string[];
  linkedMediaSourceStorages?: string[];
  defaultVideoCodecs?: number;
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
