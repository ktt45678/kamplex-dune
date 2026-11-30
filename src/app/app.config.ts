import { ApplicationConfig, ErrorHandler, importProvidersFrom, inject, provideAppInitializer } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { IMAGE_LOADER } from '@angular/common';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { FullscreenOverlayContainer, OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpCache, withHttpCacheInterceptor } from '@ngneat/cashew';
import { RecaptchaSettings, RECAPTCHA_SETTINGS } from 'ng-recaptcha';
import { cloneDeep } from 'lodash-es';
import { provideSnIcons } from 'ashen-ui/core';
import { SN_DIALOG_DEFAULTS, SnDialogDefaults } from 'ashen-ui/dialog';
import { SN_TOAST_DEFAULTS, SnToastDefaults } from 'ashen-ui/toast';
import { SN_PAGINATOR_DEFAULTS, SnPaginatorDefaults } from 'ashen-ui/paginator';
import { SN_AUTOCOMPLETE_DEFAULTS, SnAutoCompleteDefaults } from 'ashen-ui/autocomplete';
import { SN_PROGRESS_SPINNER_DEFAULTS, SnProgressSpinnerDefaults } from 'ashen-ui/progress-spinner';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { TranslocoRootModule } from './transloco-root.module';
import { baseUrlInterceptor } from './core/interceptors/base-url.interceptor';
import { httpErrorInterceptor } from './core/interceptors/http-error.interceptor';
import { GlobalErrorHandler } from './core/handlers/global-error-handler';
import { appInitializer } from './core/initializers/app.initializer';
import { PermissionPipeService } from './shared/pipes/permission-pipe';
import { ImageUrlService } from './core/services';
import { CustomRouteReuseStrategy } from './core/strategies';
import { ROUTER_LOADER_CONFIG } from './shared/components/router-loader';
import { HTTP_CACHE_TTL } from '../environments/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })
    ),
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
    PermissionPipeService,
    provideAppInitializer(appInitializer),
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
    },
    {
      provide: IMAGE_LOADER,
      useFactory: () => inject(ImageUrlService).loader
    },
    {
      provide: SN_DIALOG_DEFAULTS,
      useValue: {
        confirm: { width: '500px', html: true, rejectVariant: 'text' }
      } as SnDialogDefaults
    },
    {
      provide: SN_TOAST_DEFAULTS,
      useValue: { preventDuplicates: true } as SnToastDefaults
    },
    {
      provide: SN_PAGINATOR_DEFAULTS,
      useValue: {
        reportPosition: 'start',
        justify: 'end',
        showRowsLabel: false
      } as SnPaginatorDefaults
    },
    {
      provide: SN_AUTOCOMPLETE_DEFAULTS,
      useValue: {
        showEmptyMessage: true
      } as SnAutoCompleteDefaults
    },
    {
      provide: SN_PROGRESS_SPINNER_DEFAULTS,
      useValue: {
        size: 100,
        strokeWidth: 1.5,
        variant: 'material'
      } as SnProgressSpinnerDefaults
    },
    provideSnIcons({
      'chip-remove': 'cancel',
      'page-first': 'keyboard_double_arrow_left',
      'page-last': 'keyboard_double_arrow_right'
    })
  ]
};
