import router from '@/router/desktop.ts';
import DesktopApp from './DesktopApp.vue';
import { mountDesktopApp } from './desktop-bootstrap.ts';

mountDesktopApp(DesktopApp, router);
