import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/interceptors/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { ThemeService } from './core/services/theme.service';
import { provideEchartsCore } from 'ngx-echarts';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideEchartsCore({
      echarts: async () => {
        const [core, charts, components, renderers] = await Promise.all([
          import('echarts/core'),
          import('echarts/charts'),
          import('echarts/components'),
          import('echarts/renderers'),
        ]);
        core.use([
          charts.BarChart,
          charts.LineChart,
          charts.PieChart,
          components.GridComponent,
          components.LegendComponent,
          components.TooltipComponent,
          renderers.CanvasRenderer,
        ]);
        return core;
      },
    }),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
  ],
};
