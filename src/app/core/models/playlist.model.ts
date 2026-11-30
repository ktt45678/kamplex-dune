import type { ImageFile } from './image-file.model';
import type { Media } from './media.model';

export interface Playlist {
  _id: string;
  name: string;
  thumbnailUrl?: string;
  thumbnailThumbnailUrl?: string;
  thumbnail?: ImageFile;
  thumbnailMedia?: Pick<Media, ThumbnailMediaProps>;
  itemCount: number;
  visibility: number;
  createdAt: string;
  updatedAt: string;
}

type ThumbnailMediaProps = '_id'
  | 'posterUrl'
  | 'thumbnailPosterUrl'
  | 'poster'
  | 'backdropUrl'
  | 'thumbnailBackdropUrl'
  | 'backdrop';
