import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AppPlatformService {
  // 2x2 AVIF
  private readonly avifProbe = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';

  avifSupported = true;

  async detect(): Promise<void> {
    await Promise.all([
      this.detectAvif()
    ]);
  }

  private detectAvif(): Promise<void> {
    const image = new Image();
    return new Promise(resolve => {
      image.onload = () => { this.avifSupported = image.width > 0; resolve(); };
      image.onerror = () => { this.avifSupported = false; resolve(); };
      image.src = this.avifProbe;
    });
  }
}
