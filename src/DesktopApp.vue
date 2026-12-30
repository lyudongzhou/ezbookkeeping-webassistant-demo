<template>
    <v-app>
        <router-view />
    </v-app>

    <v-snackbar class="cursor-pointer" color="notification-background" location="top"
                :multi-line="true" :timeout="-1" :close-on-content-click="true" v-model="showNotification">
        <v-tooltip activator="parent">{{ tt('Click to close') }}</v-tooltip>
        <div class="d-inline-flex">
            <img alt="logo" class="notification-logo" :src="APPLICATION_LOGO_PATH" />
            <span class="ms-2">{{ tt('global.app.title') }}</span>
        </div>
        <div>
            {{ currentNotificationContent }}
        </div>
    </v-snackbar>

    <v-snackbar-queue :total-visible="3" display-strategy="overflow" :close-text="tt('Close')" v-model="toastQueue">
        <template #actions="{ props }">
            <v-btn variant="text" color="primary" v-bind="props">{{ tt('Close') }}</v-btn>
        </template>
    </v-snackbar-queue>

    <div v-if="showWebAssistant" :class="isDarkTheme ? 'wa-theme-dark' : 'wa-theme-light'">
        <HostAssistantDock
            :create-runtime="createRuntime"
            :services="assistantServices"
            ws-base="/ws"
            agent-provider="both"
            :enable-web-mcp="true"
            :enable-window-bridge="true"
            :enable-attachments="true"
            :enable-user-rules="true"
            user-rules-storage-key="ezbookkeeping:wa-user-rules:v1"
            layout="dock"
            placement="bottom-right"
            :default-open="false"
            title="AI 记账助手"
            badge="Web-MCP"
            open-label="AI 助手"
            placeholder="例如：帮我记一笔今天午饭支出 35 元，或上传 CSV 账单…"
            hello-title="ezBookkeeping AI 助手"
            hello-hint="支持内置 AI 对话与本地 MCP/CLI 接入：可筛选账单、切换图表、预填表单（最终保存由你确认）。"
            :suggestions="assistantSuggestions"
        />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, getCurrentInstance } from 'vue';
import { useRouter, useRoute } from 'vue-router';

import { useTheme } from 'vuetify';
import { register } from 'register-service-worker';
import { createVueHostRuntimeBinding } from '@webassistant/wc-runtime-vue/host-router';
import { HostAssistantDock } from '@webassistant/chat-client';
import '@webassistant/chat-client/style.css';

import { useI18n } from '@/locales/helpers.ts';

import { useRootStore } from '@/stores/index.ts';
import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useTokensStore } from '@/stores/token.ts';
import { useExchangeRatesStore } from '@/stores/exchangeRates.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import { APPLICATION_LOGO_PATH } from '@/consts/asset.ts';
import { ThemeType } from '@/core/theme.ts';

import { isObject, isString } from '@/lib/common.ts';
import { isProduction } from '@/lib/version.ts';
import { initMapProvider } from '@/lib/map/index.ts';
import { isUserLogined, isUserUnlocked } from '@/lib/userstate.ts';
import { updateMapCacheExpiration, updateTransactionPictureCacheExpiration } from '@/lib/cache.ts';
import { getSystemTheme, setExpenseAndIncomeAmountColor } from '@/lib/ui/common.ts';
import logger from '@/lib/logger.ts';

interface SnackbarMessage {
    text: string;
    style: string;
    onDismiss: (reason: string) => void;
}

const { tt, te, getCurrentLanguageInfo, setLanguage, initLocale } = useI18n();

const theme = useTheme();
const router = useRouter();
const route = useRoute();
const app = getCurrentInstance()?.appContext.app;

const assistantServices = {
    t: (key: string) => tt(key),
    extras: {
        getCurrentRoute: () => route.fullPath
    }
};

const { createRuntime } = createVueHostRuntimeBinding({
    router,
    app,
    services: assistantServices,
    shellMethods: {
        setTheme(mode: 'light' | 'dark' | 'auto') {
            if (mode === 'light') {
                settingsStore.setTheme(ThemeType.Light);
                theme.change(ThemeType.Light);
            } else if (mode === 'dark') {
                settingsStore.setTheme(ThemeType.Dark);
                theme.change(ThemeType.Dark);
            } else {
                settingsStore.setTheme('auto');
                theme.change(getSystemTheme());
            }

            return {
                theme: mode,
                applied: true
            };
        }
    }
});

const assistantSuggestions: string[] = [
    '帮我记一笔今天午饭支出 35 元',
    '查询本月的所有支出账单',
    '看看今年每月的收支趋势图'
];

const isDarkTheme = computed<boolean>(() => theme.global.current.value.dark);

const AUTH_ROUTES = new Set<string>([
    '/login',
    '/signup',
    '/verify_email',
    '/forgetpassword',
    '/resetpassword',
    '/oauth2_callback',
    '/unlock'
]);

const showWebAssistant = computed<boolean>(() => {
    const currentPath = route.path;
    return !AUTH_ROUTES.has(currentPath) && isUserLogined() && isUserUnlocked();
});

const rootStore = useRootStore();
const desktopPageStore = useDesktopPageStore();
const settingsStore = useSettingsStore();
const userStore = useUserStore();
const tokensStore = useTokensStore();
const exchangeRatesStore = useExchangeRatesStore();

const initialRoutePath: string = (() => {
    if (!window.location.hash) {
        return '/';
    }

    const hash = window.location.hash;
    const hashIndex = hash.indexOf('#/');

    if (hashIndex < 0) {
        return '/';
    }

    const routePath = hash.substring(hashIndex + 1);
    const queryIndex = routePath.indexOf('?');

    if (queryIndex < 0) {
        return routePath;
    }

    return routePath.substring(0, queryIndex);
})();

const showNotification = ref<boolean>(false);

const toastQueue = computed<SnackbarMessage[]>({
    get: () => {
        const localizedToasts: SnackbarMessage[] = [];

        for (const toast of desktopPageStore.pendingToastQueue) {
            const snackbarMessage: SnackbarMessage = {
                text: '',
                style: 'z-index: 10000',
                onDismiss: () => {
                    desktopPageStore.removeShowingToast(toast.id);
                }
            };

            if (toast.type === 'message') {
                if (toast.options) {
                    snackbarMessage.text = tt(toast.message, toast.options);
                } else {
                    snackbarMessage.text = tt(toast.message);
                }
            } else if (toast.type === 'error') {
                if (isObject(toast.error) && 'message' in toast.error && toast.error.message) {
                    snackbarMessage.text = te(toast.error.message);
                } else if (isObject(toast.error) && 'error' in toast.error) {
                    snackbarMessage.text = te(toast.error);
                } else if (isString(toast.error)) {
                    snackbarMessage.text = te(toast.error);
                } else {
                    snackbarMessage.text = tt('An error occurred');
                }
            } else {
                snackbarMessage.text = tt('An error occurred');
            }

            localizedToasts.push(snackbarMessage);
        }

        return localizedToasts;
    },
    set: (newValue: SnackbarMessage[]) => {
        const oldCount = desktopPageStore.pendingToastQueue.length;
        const newCount = newValue.length;

        if (newCount < oldCount) {
            desktopPageStore.removePendingToast(oldCount - newCount);
        }
    }
});

const currentNotificationContent = computed<string | null>(() => rootStore.currentNotification);

onMounted(() => {
    document.addEventListener('DOMContentLoaded', () => {
        const languageInfo = getCurrentLanguageInfo();
        initMapProvider(languageInfo?.alternativeLanguageTag);
    });
});

watch(currentNotificationContent, (newValue) => {
    showNotification.value = !!newValue;
});

if (settingsStore.appSettings.theme === ThemeType.Light) {
    theme.change(ThemeType.Light);
} else if (settingsStore.appSettings.theme === ThemeType.Dark) {
    theme.change(ThemeType.Dark);
} else {
    theme.change(getSystemTheme());
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    if (settingsStore.appSettings.theme === 'auto') {
        if (e.matches) {
            theme.change(ThemeType.Dark);
        } else {
            theme.change(ThemeType.Light);
        }
    }
});

initLocale(userStore.currentUserLanguage, settingsStore.appSettings.timeZone).then(localeDefaultSettings => {
    settingsStore.updateLocalizedDefaultSettings(localeDefaultSettings);
}).catch(error => {
    logger.error('failed to initialize locale', error);

    if (!error.processed) {
        desktopPageStore.addErrorToast(error);
    }
});

setExpenseAndIncomeAmountColor(userStore.currentUserExpenseAmountColor, userStore.currentUserIncomeAmountColor);

if (isUserLogined() && initialRoutePath !== '/verify_email' && initialRoutePath !== '/resetpassword' && initialRoutePath !== '/oauth2_callback') {
    if (!settingsStore.appSettings.applicationLock || isUserUnlocked()) {
        // refresh token if user is logined
        tokensStore.refreshTokenAndRevokeOldToken().then(response => {
            const user = response.user;
            const languageSettings = user ? setLanguage(user.language).catch(error => {
                if (!error.processed) {
                    desktopPageStore.addErrorToast(error);
                }

                return Promise.reject(error);
            }) : Promise.reject();

            languageSettings.then(localeDefaultSettings => {
                settingsStore.updateLocalizedDefaultSettings(localeDefaultSettings);
            }).finally(() => {
                if (user) {
                    setExpenseAndIncomeAmountColor(user.expenseAmountColor, user.incomeAmountColor);

                    if (response.notificationContent) {
                        rootStore.setNotificationContent(response.notificationContent);
                    }
                }

                updateMapCacheExpiration(settingsStore.appSettings.mapCacheExpiration);
                updateTransactionPictureCacheExpiration(settingsStore.appSettings.transactionPictureCacheExpiration);
                exchangeRatesStore.removeExpiredExchangeRates(true);
                exchangeRatesStore.autoUpdateExchangeRatesData();
            });
        }).catch(error => {
            logger.error('failed to refresh token', error);
        });
    }
}

if (isProduction()) {
    register('./sw.js', {
        registrationOptions: {
            scope: './'
        }
    });
}
</script>

<style>
.notification-logo {
    width: 1.2rem;
    height: 1.2rem;
}

.wa-theme-light {
    --wa-primary: #c67e48;
    --wa-panel-bg: rgba(255, 255, 255, 0.96);
    --wa-head-bg: rgba(248, 247, 250, 0.94);
    --wa-input-bar-bg: rgba(255, 255, 255, 0.95);
    --wa-input-bg: #f5f5f5;
    --wa-text: #2f2b3d;
    --wa-radius-lg: 16px;
    --wa-dock-width: 420px;
}

.wa-theme-dark {
    --wa-primary: #c67e48;
    --wa-panel-bg: rgba(37, 41, 60, 0.96);
    --wa-head-bg: rgba(47, 51, 73, 0.94);
    --wa-input-bar-bg: rgba(37, 41, 60, 0.95);
    --wa-input-bg: #2f3349;
    --wa-text: #e1def5;
    --wa-radius-lg: 16px;
    --wa-dock-width: 420px;
}
</style>
