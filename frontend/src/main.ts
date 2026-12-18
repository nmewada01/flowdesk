// © 2026 Naresh Mewada. All rights reserved. This repository is public for portfolio and evaluation purposes only. Copying, redistribution, or reuse without permission is not permitted.
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app.component';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
