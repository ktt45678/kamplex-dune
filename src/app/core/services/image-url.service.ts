import { ImageLoaderConfig } from '@angular/common';
import { inject, Injectable } from '@angular/core';

import { IMAGE_PROXY_URL } from '../../../environments/config';
import { ImageFile } from '../models';

import { AppPlatformService } from './app-platform.service';

interface ProxyOptions {
  width?: number;
  height?: number;
  mimeType?: string;
}

@Injectable({ providedIn: 'root' })
export class ImageUrlService {
  private readonly platform = inject(AppPlatformService);

  readonly loader = (config: ImageLoaderConfig): string =>
    this.proxyUrl(config.src, { width: config.width, mimeType: config.loaderParams?.['mimeType'] });

  url(image: ImageFile | null | undefined, size?: number): string | undefined {
    if (!image?.url) return undefined;
    return this.proxyUrl(image.url, { width: size, height: size, mimeType: image.mimeType });
  }

  private proxyUrl(src: string, { width, height, mimeType }: ProxyOptions): string {
    const params = new URLSearchParams({ url: src });
    width && params.set('w', String(width));
    height && params.set('h', String(height));
    // Do not enlarge past the original
    (width || height) && params.set('we', '');
    params.set('maxage', '1M');
    if (mimeType === 'image/gif')
      params.set('n', '-1');
    // Convert AVIF images for browsers that can't show them
    else if (mimeType === 'image/avif' && !this.platform.avifSupported)
      params.set('output', 'jpg');
    return `${IMAGE_PROXY_URL}/?${params.toString()}`;
  }
}
