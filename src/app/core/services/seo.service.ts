import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Meta, MetaDefinition, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';

import { SITE_NAME } from '../../../environments/config';

export interface SeoData {
  title?: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  type?: 'website' | 'video.movie' | 'video.tv_show' | 'video.episode' | 'profile';
  // Canonical path such as /details/123-slug. Defaults to the current path
  canonicalPath?: string;
  // Private pages to keep out of search results
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly managedTags = [
    'name="description"', 'name="robots"',
    'property="og:title"', 'property="og:description"', 'property="og:type"', 'property="og:url"',
    'property="og:image"', 'property="og:image:alt"', 'property="og:image:width"', 'property="og:image:height"',
    'name="twitter:card"', 'name="twitter:title"', 'name="twitter:description"', 'name="twitter:image"'
  ];
  private readonly jsonLdId = 'kp-json-ld';
  private readonly descriptionMaxLength = 200;
  private readonly maxCachedPages = 30;
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  // Last data per URL, to restore tags on reused pages
  private readonly pages = new Map<string, SeoData>();

  set(data: SeoData): void {
    const key = this.cacheKey(this.router.url);
    this.pages.delete(key);
    this.pages.set(key, data);
    if (this.pages.size > this.maxCachedPages)
      this.pages.delete(this.pages.keys().next().value!);
    this.apply(data);
  }

  restore(url: string): boolean {
    const data = this.pages.get(this.cacheKey(url));
    if (!data) return false;
    this.apply(data);
    return true;
  }

  private cacheKey(url: string): string {
    return url.split('#')[0];
  }

  private apply(data: SeoData): void {
    this.clear();
    const title = data.title ? `${data.title} - ${SITE_NAME}` : SITE_NAME;
    const description = data.description ? this.trimDescription(data.description) : undefined;
    const url = this.absoluteUrl(data.canonicalPath ?? this.document.location.pathname);
    this.title.setTitle(title);
    const tags: MetaDefinition[] = [
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: data.title || SITE_NAME },
      { property: 'og:type', content: data.type || 'website' },
      { property: 'og:url', content: url },
      { name: 'twitter:card', content: data.image ? 'summary_large_image' : 'summary' },
      { name: 'twitter:title', content: data.title || SITE_NAME }
    ];
    if (description) {
      tags.push(
        { name: 'description', content: description },
        { property: 'og:description', content: description },
        { name: 'twitter:description', content: description }
      );
    }
    if (data.image) {
      tags.push(
        { property: 'og:image', content: data.image },
        { name: 'twitter:image', content: data.image }
      );
      data.imageAlt && tags.push({ property: 'og:image:alt', content: data.imageAlt });
      data.imageWidth && tags.push({ property: 'og:image:width', content: String(data.imageWidth) });
      data.imageHeight && tags.push({ property: 'og:image:height', content: String(data.imageHeight) });
    }
    if (data.noindex)
      tags.push({ name: 'robots', content: 'noindex' });
    tags.forEach(tag => this.meta.updateTag(tag));
    this.setCanonical(data.noindex ? undefined : url);
    this.setJsonLd(data.jsonLd);
  }

  clear(): void {
    this.title.setTitle(SITE_NAME);
    this.managedTags.forEach(selector => this.meta.removeTag(selector));
    this.setCanonical(undefined);
    this.setJsonLd(undefined);
  }

  absoluteUrl(path: string): string {
    return new URL(path, this.document.location.origin).toString();
  }

  private trimDescription(text: string): string {
    const value = text.replace(/\s+/g, ' ').trim();
    if (value.length <= this.descriptionMaxLength) return value;
    const cut = value.lastIndexOf(' ', this.descriptionMaxLength - 1);
    return value.substring(0, cut > 0 ? cut : this.descriptionMaxLength - 1) + '…';
  }

  private setCanonical(url: string | undefined): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!url) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = url;
  }

  private setJsonLd(data: Record<string, unknown> | undefined): void {
    let script = this.document.getElementById(this.jsonLdId);
    if (!data) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.document.createElement('script');
      script.id = this.jsonLdId;
      script.setAttribute('type', 'application/ld+json');
      this.document.head.appendChild(script);
    }
    // Escape "<" so the prerendered HTML can't close the tag early
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c');
  }
}
