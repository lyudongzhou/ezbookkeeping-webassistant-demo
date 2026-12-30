import router from '@/router/ai.ts';
import AIApp from './AIApp.vue';
import { mountDesktopApp } from './desktop-bootstrap.ts';

mountDesktopApp(AIApp, router);
