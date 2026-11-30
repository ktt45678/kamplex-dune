import type { ImageFile } from './image-file.model';
import type { MediaExternalStreams } from './media-external-streams.model';
import type { MediaSubtitle } from './media-subtitle.model';

export interface Movie {
  status: number;
  stillUrl?: string;
  thumbnailStillUrl?: string;
  still?: ImageFile;
  subtitles: MediaSubtitle[];
  extStreams: MediaExternalStreams;
}
