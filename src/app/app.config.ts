import { ApplicationConfig, ErrorHandler, importProvidersFrom, APP_INITIALIZER } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { FullscreenOverlayContainer, OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpCache, withHttpCacheInterceptor } from '@ngneat/cashew';
import { RecaptchaSettings, RECAPTCHA_SETTINGS } from 'ng-recaptcha';
import { DialogService } from 'primeng/dynamicdialog';
import { MessageService } from 'primeng/api';
import { cloneDeep } from 'lodash-es';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { TranslocoRootModule } from './transloco-root.module';
import { baseUrlInterceptor } from './core/interceptors/base-url.interceptor';
import { httpErrorInterceptor } from './core/interceptors/http-error.interceptor';
import { GlobalErrorHandler } from './core/handlers/global-error-handler';
import { AppInitializer } from './core/initializers/app.initializer';
import { AuthService } from './core/services';
import { PermissionPipeService } from './shared/pipes/permission-pipe';
import { CustomRouteReuseStrategy } from './core/strategies';
import { ROUTER_LOADER_CONFIG } from './shared/components/router-loader';
import { HTTP_CACHE_TTL } from '../environments/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withXhr(),
      withInterceptors([baseUrlInterceptor, httpErrorInterceptor, withHttpCacheInterceptor()])
    ),
    provideAnimations(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.production,
      registrationStrategy: 'registerWhenStable:30000'
    }),
    provideHttpCache({
      ttl: HTTP_CACHE_TTL,
      responseSerializer(body: any) {
        return cloneDeep(body);
      }
    }),
    importProvidersFrom(
      TranslocoRootModule
    ),
    DialogService,
    MessageService,
    PermissionPipeService,
    {
      provide: APP_INITIALIZER,
      useFactory: AppInitializer,
      multi: true,
      deps: [AuthService]
    },
    {
      provide: ErrorHandler,
      useClass: GlobalErrorHandler
    },
    {
      provide: RECAPTCHA_SETTINGS,
      useValue: { siteKey: environment.recaptchaSiteKey } as RecaptchaSettings
    },
    {
      provide: OverlayContainer,
      useClass: FullscreenOverlayContainer
    },
    {
      provide: RouteReuseStrategy,
      useClass: CustomRouteReuseStrategy
    },
    {
      provide: ROUTER_LOADER_CONFIG,
      useValue: { latencyThreshold: 100 }
    }
  ]
};
