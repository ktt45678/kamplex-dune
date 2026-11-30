import type { ImageFile } from './image-file.model';
import { Media } from './media.model';

export interface MediaCollection {
  _id: string;
  name: string;
  mediaCount: number;
  posterUrl?: string;
  thumbnailPosterUrl?: string;
  poster?: ImageFile;
  backdropUrl?: string;
  thumbnailBackdropUrl?: string;
  backdrop?: ImageFile;
  media?: Media[];
  createdAt: Date;
  updatedAt: Date;
  _translated?: boolean;
}
