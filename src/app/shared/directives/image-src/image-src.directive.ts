import { IMAGE_LOADER } from '@angular/common';
import { booleanAttribute, Directive, effect, ElementRef, inject, input, numberAttribute, Renderer2 } from '@angular/core';

import { IMAGE_FALLBACK_WIDTH, IMAGE_WIDTHS } from '../../../../environments/config';
import { ImageFile } from '../../../core/models';
import { ImageCacheService, ImageVisibilityService } from '../../../core/services';
import { toHexColor } from '../../../core/utils';

export type ImageSource = ImageFile | string | null | undefined;
export type ImagePlaceholderMode = 'auto' | 'thumbhash' | 'color' | 'none';
type ImageState = 'loading' | 'loaded' | 'error';

@Directive({
  standalone: true,
  selector: '[appImageSrc]'
})
export class ImageSrcDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly loader = inject(IMAGE_LOADER);
  private readonly cache = inject(ImageCacheService);
  private readonly visibility = inject(ImageVisibilityService);
  // Empty image when error
  private readonly blankImage = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  private ownStyles: string[] = [];

  readonly appImageSrc = input<ImageSource>();
  readonly sizes = input<string>();
  readonly displayWidth = input(undefined, {
    transform: (value: unknown) => value == null ? undefined : numberAttribute(value)
  });
  readonly placeholder = input<string | null>();
  readonly placeholderColor = input<number | null>();
  readonly placeholderMode = input<ImagePlaceholderMode>('auto');
  readonly errorImage = input<string>();
  readonly priority = input(false, { transform: booleanAttribute });
  // Load background images outside the viewport
  readonly offset = input(300, { transform: numberAttribute });

  constructor() {
    effect(onCleanup => {
      const source = this.appImageSrc();
      if (this.host instanceof HTMLImageElement)
        onCleanup(this.loadImage(this.host, source));
      else
        onCleanup(this.loadBackground(source));
    });
  }

  private loadImage(img: HTMLImageElement, source: ImageSource): () => void {
    if (!source) {
      ['src', 'srcset', 'sizes'].forEach(name => this.renderer.removeAttribute(img, name));
      this.clearPlaceholder();
      this.setState(null);
      return () => undefined;
    }
    const key = this.keyOf(source);
    const priority = this.priority();
    const lazy = !priority;
    this.cache.isLoaded(key) ? this.clearPlaceholder() : this.showPlaceholder(source);
    this.setState('loading');
    this.renderer.setAttribute(img, 'loading', lazy ? 'lazy' : 'eager');
    this.renderer.setAttribute(img, 'fetchpriority', priority ? 'high' : 'auto');
    this.renderer.setAttribute(img, 'decoding', priority ? 'sync' : 'async');
    if (typeof source === 'string') {
      this.renderer.removeAttribute(img, 'srcset');
      this.renderer.removeAttribute(img, 'sizes');
      this.renderer.setAttribute(img, 'src', source);
    } else {
      const sizes = this.sizes() ?? (this.displayWidth() ? `${this.displayWidth()}px` : '100vw');
      // auto only works on lazy images
      this.renderer.setAttribute(img, 'sizes', lazy ? `auto, ${sizes}` : sizes);
      this.renderer.setAttribute(img, 'srcset', this.srcset(source));
      this.renderer.setAttribute(img, 'src', this.urlFor(source, this.fallbackWidth()));
    }
    let failed = false;
    const onLoad = () => {
      // The error image or the blank stand-in loading is not the source loading
      if (failed) return;
      this.cache.markLoaded(key);
      this.clearPlaceholder();
      this.setState('loaded');
    };
    const onError = () => {
      const errorImage = this.errorImage();
      failed = true;
      this.setState('error');
      this.renderer.removeAttribute(img, 'srcset');
      this.renderer.removeAttribute(img, 'sizes');
      if (errorImage && img.getAttribute('src') !== errorImage) {
        this.clearPlaceholder();
        this.renderer.setAttribute(img, 'src', errorImage);
      } else if (!errorImage) {
        this.renderer.setAttribute(img, 'src', this.blankImage);
      }
    };
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
    return () => {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
    };
  }

  private loadBackground(source: ImageSource): () => void {
    if (!source) {
      this.clearPlaceholder();
      this.setState(null);
      return () => undefined;
    }
    const key = this.keyOf(source);
    const preload = new Image();
    this.showPlaceholder(source);
    this.setState('loading');
    const start = (width: number) => {
      const url = typeof source === 'string' ? source : this.urlFor(source, this.snapWidth(width * devicePixelRatio));
      preload.onload = () => {
        this.cache.markLoaded(key);
        this.clearPlaceholder();
        this.setBackground(url);
        this.setState('loaded');
      };
      preload.onerror = () => {
        const errorImage = this.errorImage();
        this.setState('error');
        if (!errorImage)
          return;
        this.clearPlaceholder();
        this.setBackground(errorImage);
      };
      preload.src = url;
    };
    const stop = this.priority() || this.cache.isLoaded(key)
      ? (start(this.host.getBoundingClientRect().width), () => undefined)
      : this.visibility.whenVisible(this.host, this.offset(), entry => start(entry.boundingClientRect.width));
    return () => {
      stop();
      preload.onload = preload.onerror = null;
    };
  }

  private srcset(image: ImageFile): string {
    const displayWidth = !this.sizes() && this.displayWidth();
    // A fixed width needs no more than 3x
    const widths = displayWidth ? IMAGE_WIDTHS.filter(width => width <= this.snapWidth(displayWidth * 3)) : IMAGE_WIDTHS;
    return widths.map(width => `${this.urlFor(image, width)} ${width}w`).join(', ');
  }

  private snapWidth(pixels: number): number {
    // Nearby sizes share a cached file
    return IMAGE_WIDTHS.find(width => width >= pixels) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];
  }

  private fallbackWidth(): number {
    const displayWidth = this.displayWidth();
    return displayWidth ? this.snapWidth(displayWidth * 2) : IMAGE_FALLBACK_WIDTH;
  }

  private urlFor(image: ImageFile, width: number): string {
    return this.loader({ src: image.url, width, loaderParams: { mimeType: image.mimeType } });
  }

  private keyOf(source: ImageFile | string): string {
    return typeof source === 'string' ? source : source.url;
  }

  private showPlaceholder(source: ImageFile | string): void {
    const mode = this.placeholderMode();
    const image = typeof source === 'string' ? null : source;
    const hash = this.placeholder() ?? image?.placeholder;
    const color = this.placeholderColor() ?? image?.color;
    this.clearPlaceholder();
    if (hash && (mode === 'auto' || mode === 'thumbhash')) {
      this.setBackground(this.cache.getPlaceholderUrl(hash));
    } else if (color != null && (mode === 'auto' || mode === 'color')) {
      this.setOwnStyle('background-color', toHexColor(color)!);
    }
  }

  private clearPlaceholder(): void {
    this.ownStyles.forEach(style => this.renderer.removeStyle(this.host, style));
    this.ownStyles = [];
  }

  private setBackground(url: string): void {
    this.setOwnStyle('background-image', `url("${url.replace(/"/g, '%22')}")`);
    this.setOwnStyle('background-size', 'cover');
    this.setOwnStyle('background-position', 'center');
    this.setOwnStyle('background-repeat', 'no-repeat');
  }

  private setOwnStyle(style: string, value: string): void {
    this.renderer.setStyle(this.host, style, value);
    this.ownStyles.push(style);
  }

  private setState(state: ImageState | null): void {
    state ? this.renderer.setAttribute(this.host, 'data-image', state) : this.renderer.removeAttribute(this.host,
      'data-image');
  }
}
