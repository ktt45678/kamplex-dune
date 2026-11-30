import type { ImageFile } from './image-file.model';

export interface MovieStatus {
  status: number;
  stillUrl?: string;
  thumbnailStillUrl?: string;
  still?: ImageFile;
}
