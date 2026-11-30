import { Injectable } from '@angular/core';

type VisibleCallback = (entry: IntersectionObserverEntry) => void;

@Injectable({ providedIn: 'root' })
export class ImageVisibilityService {
  private readonly observers = new Map<string, IntersectionObserver>();
  private readonly callbacks = new WeakMap<Element, VisibleCallback>();

  whenVisible(element: Element, margin: number, visible: VisibleCallback): () => void {
    if (typeof IntersectionObserver === 'undefined') {
      visible({ target: element, boundingClientRect: element.getBoundingClientRect() } as IntersectionObserverEntry);
      return () => undefined;
    }
    const observer = this.observerFor(`${margin}px`);
    this.callbacks.set(element, visible);
    observer.observe(element);
    return () => {
      observer.unobserve(element);
      this.callbacks.delete(element);
    };
  }

  private observerFor(rootMargin: string): IntersectionObserver {
    let observer = this.observers.get(rootMargin);
    if (!observer) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const callback = this.callbacks.get(entry.target);
          observer!.unobserve(entry.target);
          this.callbacks.delete(entry.target);
          callback?.(entry);
        }
      }, { rootMargin });
      this.observers.set(rootMargin, observer);
    }
    return observer;
  }
}
