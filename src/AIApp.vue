<template>
    <v-app class="ai-app-root" :class="isDarkTheme ? 'ai-mode-dark wa-theme-dark' : 'ai-mode-light wa-theme-light'">
        <!-- Minimal Floating AI Top Bar (when logged in) -->
        <header v-if="showAIWorkspace" class="ai-floating-topbar">
            <div class="ai-topbar-left">
                <button class="ai-brand-pill" type="button" @click="returnToCommandHub">
                    <span class="ai-brand-orb"></span>
                    <span class="ai-brand-text">ezBookkeeping <em>AI</em></span>
                </button>

                <template v-if="!isOnCommandHub">
                    <span class="ai-topbar-sep">/</span>
                    <button class="ai-back-hub-btn" type="button" @click="returnToCommandHub">
                        <span>← 返回 AI 指挥台</span>
                    </button>
                    <span class="ai-current-page-chip">
                        <span class="ai-chip-dot" :class="{ 'is-agent': assistant.navigationSource.value === 'agent' }"></span>
                        <span>{{ currentPageLabel }}</span>
                    </span>
                </template>

                <div v-if="overlayStore.overlays.length" class="ai-topbar-focus-pills">
                    <button
                        v-for="ov in overlayStore.overlays"
                        :key="ov.id"
                        type="button"
                        class="ai-focus-chip"
                        :class="{ active: ov.id === overlayStore.focusId.value }"
                        @click="overlayStore.focusOverlay(ov.id)"
                    >
                        <span class="ai-focus-chip-dot"></span>
                        <span>{{ ov.title }}</span>
                        <span class="ai-focus-chip-x" @click.stop="overlayStore.closeOverlay(ov.id)">×</span>
                    </button>
                </div>
            </div>

            <div class="ai-topbar-right">
                <!-- Secondary manual navigation drawer menu -->
                <div class="ai-nav-dropdown-wrap">
                    <button class="ai-ghost-btn" type="button" @click.stop="showQuickNav = !showQuickNav">
                        <span>页面直达</span>
                        <span class="ai-caret">▾</span>
                    </button>
                    <div v-if="showQuickNav" class="ai-quick-nav-menu" @click.stop>
                        <div class="ai-quick-nav-title">辅助页面跳转（AI 优先）</div>
                        <button
                            v-for="item in quickNavItems"
                            :key="item.path"
                            type="button"
                            class="ai-quick-nav-item"
                            :class="{ active: route.path === item.path }"
                            @click="navigateQuick(item.path)"
                        >
                            <span class="ai-qnav-icon">{{ item.icon }}</span>
                            <span class="ai-qnav-label">{{ item.title }}</span>
                        </button>
                    </div>
                </div>

                <button class="ai-ghost-btn" type="button" @click="toggleTheme" :title="isDarkTheme ? '切换浅色模式' : '切换暗黑模式'">
                    <span>{{ isDarkTheme ? '☀️' : '🌙' }}</span>
                </button>

                <a class="ai-ghost-btn ai-compare-link" href="./desktop.html" title="切换到传统温和升级版对比">
                    <span>温和版 ↗</span>
                </a>
            </div>
        </header>

        <!-- 100% Full-Screen De-noised Stage -->
        <main class="ai-stage-shell" :class="{ 'is-subpage': showAIWorkspace && !isOnCommandHub, 'is-auth': !showAIWorkspace }">
            <router-view />
        </main>

        <!-- Bottom-Center AI Dynamic Island (灵动岛) -->
        <div v-if="showAIWorkspace" class="ai-dynamic-island-wrap">
            <div
                class="ai-dynamic-island"
                :class="[
                    `mood-${islandMood}`,
                    { 'is-busy': isAgentBusy }
                ]"
            >
                <button class="ai-island-main" type="button" @click="openOverlay(defaultOverlayTab)">
                    <span class="ai-island-dot" :class="`dot-${islandMood}`"></span>
                    <span class="ai-island-status-text">{{ islandStatusText }}</span>
                    <span v-if="latestActivityTicker" class="ai-island-ticker">{{ latestActivityTicker }}</span>
                </button>

                <div class="ai-island-actions">
                    <button
                        class="ai-island-chip"
                        :class="{ 'is-active': isLocalConnected }"
                        type="button"
                        @click="openOverlay('local')"
                        title="本地 Agent / MCP 接管设置"
                    >
                        <span>{{ isLocalConnected ? `MCP · ${assistant.localMcpState.value.latencyMs ?? '--'}ms` : '本地 MCP' }}</span>
                    </button>
                    <button
                        class="ai-island-kbd"
                        type="button"
                        @click="toggleOverlay('chat')"
                        title="打开 / 收起 AI 悬浮指令台 (⌘K)"
                    >
                        <span>⌘K</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Floating AI Command Window (⌘K) - participates in OS-like click-to-front window layering -->
        <transition name="ai-spotlight-fade">
            <div
                v-if="showAIWorkspace && overlayOpen"
                class="ai-spotlight-backdrop"
                :style="{ zIndex: overlayStore.assistantZIndex.value }"
            >
                <div
                    class="ai-spotlight-modal"
                    role="dialog"
                    aria-label="ezBookkeeping AI 指令台"
                    @pointerdown.capture="overlayStore.bringAssistantToFront()"
                >
                    <div class="ai-spotlight-header">
                        <div class="ai-spotlight-tabs">
                            <button
                                type="button"
                                class="ai-stab"
                                :class="{ active: activeOverlayTab === 'chat' }"
                                @click="activeOverlayTab = 'chat'"
                            >
                                <span>💬 AI 指令对话</span>
                                <span class="ai-stab-dot" :class="`ws-${assistant.wsStatus.value}`"></span>
                            </button>
                            <button
                                type="button"
                                class="ai-stab"
                                :class="{ active: activeOverlayTab === 'local' }"
                                @click="activeOverlayTab = 'local'"
                            >
                                <span>🔌 本地 Agent 接管</span>
                                <span v-if="isLocalConnected" class="ai-stab-badge">已连接</span>
                            </button>
                            <button
                                type="button"
                                class="ai-stab"
                                :class="{ active: activeOverlayTab === 'rules' }"
                                @click="activeOverlayTab = 'rules'"
                            >
                                <span>📜 个人规则</span>
                                <span v-if="userRules.activeRules.value.length" class="ai-stab-count">{{ userRules.activeRules.value.length }}</span>
                            </button>
                        </div>

                        <div class="ai-spotlight-header-right">
                            <button
                                type="button"
                                class="ai-icon-btn"
                                :class="{ active: keepOverlayOpen }"
                                @click="keepOverlayOpen = !keepOverlayOpen"
                                :title="keepOverlayOpen ? '已固定：AI 操作页面时不自动收起' : '自动收起：AI 跳转或弹窗时自动收起浮层'"
                            >
                                {{ keepOverlayOpen ? '📌 已固定' : '自动收起' }}
                            </button>
                            <button
                                v-if="activeOverlayTab === 'chat'"
                                type="button"
                                class="ai-icon-btn"
                                @click="assistant.startNewSession()"
                                title="开始新会话"
                            >
                                新会话
                            </button>
                            <button type="button" class="ai-close-btn" @click="closeOverlay" aria-label="关闭">
                                ✕
                            </button>
                        </div>
                    </div>

                    <div class="ai-spotlight-body">
                        <!-- Tab 1: Server Agent Chat -->
                        <div v-show="activeOverlayTab === 'chat'" class="ai-spotlight-pane ai-chat-pane">
                            <HostAssistantChat
                                :messages="assistant.messages.value"
                                :loading="assistant.loading.value"
                                :activities="assistant.activities.value"
                                :plan="assistant.plan.value"
                                :ask="assistant.ask.value"
                                :mode="assistant.mode.value"
                                :suggestions="assistantSuggestions"
                                :enable-attachments="true"
                                placeholder="描述你想完成的财务操作，或拖入 CSV / JSON 账单文件…"
                                hello-title="ezBookkeeping AI 指挥台"
                                hello-hint="支持一句话记账（自动/需确认双策略）、查账筛选、统计趋势、洞察探索、账户对账与汇率换算。"
                                @send="onChatSend"
                                @cancel="assistant.cancel()"
                                @approve-plan="(p) => assistant.confirmPlan(p)"
                                @step-done="(id) => assistant.completeStep(assistant.plan.value ?? undefined, id)"
                                @revision-open="() => assistant.plan.value && assistant.beginPlanRevision(assistant.plan.value.message.planId)"
                                @revision-input="(d) => assistant.updatePlanDraft(d)"
                                @revision-cancel="assistant.cancelPlanRevision()"
                                @revise="() => assistant.plan.value && assistant.revisePlan(assistant.plan.value.draft ?? '', assistant.plan.value)"
                                @replan="assistant.replan()"
                                @cancel-plan="assistant.cancelPlan()"
                                @answer="(text, qid) => onAnswerAsk(text, qid)"
                                @dismiss-ask="assistant.dismissAsk()"
                                @change-mode="(m) => { requestedMode = m }"
                            />
                        </div>

                        <!-- Tab 2: Local Agent / MCP Panel -->
                        <div v-show="activeOverlayTab === 'local'" class="ai-spotlight-pane ai-local-pane">
                            <LocalAgentPanel
                                :local-state="assistant.localMcpState.value"
                                :current-tag="assistant.currentTag.value"
                                :page-title="currentPageLabel"
                                :activities="assistant.activities.value"
                                :can-switch-server="true"
                                @connect-ws="(payload) => assistant.connectLocalWs(payload)"
                                @disconnect-ws="assistant.disconnectLocalWs()"
                                @pause="assistant.pauseLocalMcp()"
                                @resume="assistant.resumeLocalMcp()"
                                @switch-server="activeOverlayTab = 'chat'"
                                @minimize="closeOverlay"
                                @clear-activities="assistant.clearActivities()"
                            />
                        </div>

                        <!-- Tab 3: Personal User Rules -->
                        <div v-show="activeOverlayTab === 'rules'" class="ai-spotlight-pane ai-rules-pane">
                            <div class="ai-rules-intro">
                                添加你的个人记账习惯（如“星巴克默认归到咖啡分类、用招商信用卡”），将自动持久化到浏览器并随每次对话生效。
                            </div>
                            <div class="ai-rule-form">
                                <input v-model="newRuleName" class="ai-rule-input" placeholder="规则名称（如：咖啡消费习惯）" />
                                <textarea v-model="newRuleContent" class="ai-rule-textarea" rows="3" placeholder="输入规则内容，支持 Markdown…"></textarea>
                                <div class="ai-rule-form-actions">
                                    <button type="button" class="ai-primary-btn" :disabled="!newRuleContent.trim()" @click="addPersonalRule">
                                        保存规则
                                    </button>
                                </div>
                            </div>
                            <div v-if="userRules.rules.value.length" class="ai-rules-list">
                                <div v-for="rule in userRules.rules.value" :key="rule.id" class="ai-rule-card">
                                    <div class="ai-rule-card-head">
                                        <strong>{{ rule.name || '未命名规则' }}</strong>
                                        <div class="ai-rule-card-btns">
                                            <button type="button" class="ai-mini-btn" @click="userRules.toggleRule(rule.id)">
                                                {{ rule.enabled ? '已启用' : '已禁用' }}
                                            </button>
                                            <button type="button" class="ai-mini-btn danger" @click="userRules.removeRule(rule.id)">
                                                删除
                                            </button>
                                        </div>
                                    </div>
                                    <p class="ai-rule-card-body">{{ rule.content }}</p>
                                </div>
                            </div>
                            <div v-else class="ai-rules-empty">
                                暂未添加个人规则
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </transition>

        <!-- Unified Global Floating Overlay Host (drag, min/max, focus highlight) -->
        <OverlayHost v-if="showAIWorkspace" :dark="isDarkTheme" />

        <!-- Toast Notifications (from ezBookkeeping stores) -->
        <v-snackbar-queue :total-visible="3" display-strategy="overflow" :close-text="tt('Close')" v-model="toastQueue">
            <template #actions="{ props }">
                <v-btn variant="text" color="primary" v-bind="props">{{ tt('Close') }}</v-btn>
            </template>
        </v-snackbar-queue>
    </v-app>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, provide, getCurrentInstance } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useTheme } from 'vuetify';

import { createVueHostRuntimeBinding } from '@webassistant/wc-runtime-vue/host-router';
import {
    useWebAssistant,
    useUserRules,
    HostAssistantChat,
    LocalAgentPanel,
    isLocalMcpConnected,
    formatActivityDetail
} from '@webassistant/chat-client';
import type { AgentMode } from '@webassistant/protocol';
import type { ChatAttachment } from '@webassistant/protocol/websocket';
import '@webassistant/chat-client/style.css';

import { useI18n } from '@/locales/helpers.ts';
import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useTokensStore } from '@/stores/token.ts';
import { useExchangeRatesStore } from '@/stores/exchangeRates.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import { ThemeType } from '@/core/theme.ts';
import { isObject, isString } from '@/lib/common.ts';
import { isUserLogined, isUserUnlocked } from '@/lib/userstate.ts';
import { setExpenseAndIncomeAmountColor } from '@/lib/ui/common.ts';
import logger from '@/lib/logger.ts';

import { AI_WORKSPACE_KEY, type SpotlightTab } from '@/views/desktop/ai/aiWorkspaceContext.ts';
import OverlayHost from '@/components/desktop/overlay/OverlayHost.vue';
import { useOverlayStore } from '@/stores/overlay.ts';
import { createOverlayShellMethods, type OpenOverlayParams, type UpdateOverlayParams } from '@/lib/overlayShell.ts';

interface SnackbarMessage {
    text: string;
    style: string;
    onDismiss: (reason: string) => void;
}

const { tt, te, setLanguage, initLocale } = useI18n();
const theme = useTheme();
const router = useRouter();
const route = useRoute();
const app = getCurrentInstance()?.appContext.app;

const desktopPageStore = useDesktopPageStore();
const settingsStore = useSettingsStore();
const userStore = useUserStore();
const tokensStore = useTokensStore();
const exchangeRatesStore = useExchangeRatesStore();

// Default AI-Native workspace to Dark Aurora theme for best visual impact
const aiThemePref = localStorage.getItem('ezbookkeeping:ai-theme');
if (aiThemePref === ThemeType.Light) {
    theme.change(ThemeType.Light);
} else {
    theme.change(ThemeType.Dark);
}

const isDarkTheme = computed<boolean>(() => theme.global.current.value.dark);

function toggleTheme(): void {
    const next = isDarkTheme.value ? ThemeType.Light : ThemeType.Dark;
    theme.change(next);
    localStorage.setItem('ezbookkeeping:ai-theme', next);
}

const AUTH_ROUTES = new Set<string>([
    '/login',
    '/signup',
    '/verify_email',
    '/forgetpassword',
    '/resetpassword',
    '/oauth2_callback',
    '/unlock'
]);

const showAIWorkspace = computed<boolean>(() => !AUTH_ROUTES.has(route.path) && isUserLogined() && isUserUnlocked());
const isOnCommandHub = computed<boolean>(() => route.path === '/');

const overlayOpen = ref<boolean>(false);
const activeOverlayTab = ref<SpotlightTab>('chat');
const keepOverlayOpen = ref<boolean>(false);
const showQuickNav = ref<boolean>(false);
const requestedMode = ref<AgentMode>('auto');
const newRuleName = ref<string>('');
const newRuleContent = ref<string>('');

const userRules = useUserRules('ezbookkeeping:wa-user-rules:v1');

function addPersonalRule(): void {
    if (!newRuleContent.value.trim()) {
        return;
    }
    userRules.addRule(newRuleName.value.trim() || '自定义规则', newRuleContent.value.trim());
    newRuleName.value = '';
    newRuleContent.value = '';
}

const assistantServices = {
    t: (key: string) => tt(key),
    extras: {
        workspaceMode: 'ai-native',
        getCurrentRoute: () => route.fullPath
    }
};

function returnToCommandHub(): void {
    showQuickNav.value = false;
    if (route.path !== '/') {
        router.push('/');
    }
}

const overlayStore = useOverlayStore();
const overlayMethods = createOverlayShellMethods();

const { createRuntime } = createVueHostRuntimeBinding({
    router,
    app,
    services: assistantServices,
    shellMethods: {
        setTheme(mode: 'light' | 'dark' | 'auto') {
            const resolved = mode === 'light' ? ThemeType.Light : ThemeType.Dark;
            theme.change(resolved);
            localStorage.setItem('ezbookkeeping:ai-theme', resolved);
            return { theme: resolved, applied: true };
        },
        returnToCommandHub() {
            returnToCommandHub();
            return { returned: true, path: '/' };
        },
        openOverlay(params: OpenOverlayParams) {
            const res = overlayMethods.openOverlay(params);
            if (res.ok && !keepOverlayOpen.value) {
                overlayOpen.value = false;
            }
            return res;
        },
        updateOverlay(params: UpdateOverlayParams) {
            return overlayMethods.updateOverlay(params);
        },
        closeOverlay(idOrAll?: string) {
            return overlayMethods.closeOverlay(idOrAll);
        },
        listOverlays() {
            return overlayMethods.listOverlays();
        }
    }
});

const assistant = useWebAssistant({
    wsBase: '/ws',
    wcBase: '/wc',
    createRuntime,
    services: assistantServices,
    agentProvider: 'both',
    enableWebMcp: true,
    enableWindowBridge: true,
    getUserRules: () => userRules.activeRules.value
});

const assistantSuggestions: string[] = [
    '帮我自动记一笔今天午饭 35 元（微信零钱）',
    '查询本月大于 200 元的支出账单',
    '切换到今年每月的收支趋势图',
    '看看我现在的总资产和各账户余额'
];

const isLocalConnected = computed<boolean>(() => isLocalMcpConnected(assistant.localMcpState.value.status));
const isAgentBusy = computed<boolean>(() => assistant.loading.value || assistant.localMcpState.value.busy);

const defaultOverlayTab = computed<SpotlightTab>(() => {
    if (isLocalConnected.value && assistant.wsStatus.value !== 'connected') {
        return 'local';
    }
    return 'chat';
});

const latestActivityTicker = computed<string>(() => {
    const act = assistant.activities.value.find(item => item.kind === 'call' || item.kind === 'navigate');
    if (!act) {
        return '';
    }
    const detail = formatActivityDetail(act);
    return detail ? `· ${detail}` : '';
});

const islandMood = computed<'busy' | 'local' | 'server' | 'idle'>(() => {
    if (isAgentBusy.value) {
        return 'busy';
    }
    if (isLocalConnected.value) {
        return 'local';
    }
    if (assistant.wsStatus.value === 'connected') {
        return 'server';
    }
    return 'idle';
});

const islandStatusText = computed<string>(() => {
    if (assistant.localMcpState.value.busy) {
        const client = assistant.localMcpState.value.clientName || '本地 Agent';
        return `${client} 正在操作页面…`;
    }
    if (assistant.loading.value) {
        return 'AI 正在思考并执行…';
    }
    if (isLocalConnected.value) {
        const client = assistant.localMcpState.value.clientName || '本地 Agent';
        const count = assistant.localMcpState.value.registeredToolCount || assistant.localMcpState.value.tools.length;
        return `${client} 已接管 · ${count} 工具`;
    }
    if (assistant.wsStatus.value === 'connected') {
        return 'AI 指挥台就绪 · 问我任何财务问题';
    }
    return '点击连接本地 MCP 或按 ⌘K 呼出指令台';
});

const totalToolCount = computed<number>(() => {
    const registered = assistant.localMcpState.value.registeredToolCount || assistant.localMcpState.value.tools.length;
    return registered > 0 ? registered : 35;
});

const quickNavItems = [
    { path: '/', title: 'AI 指挥台首页', icon: '✦' },
    { path: '/transaction/list', title: '交易账单与记账', icon: '⚡' },
    { path: '/statistics/transaction', title: '统计与图表分析', icon: '📊' },
    { path: '/insights/explorer', title: '洞察探索', icon: '🔭' },
    { path: '/account/list', title: '账户与资产管理', icon: '🏦' },
    { path: '/category/list', title: '交易分类管理', icon: '🏷️' },
    { path: '/tag/list', title: '交易标签管理', icon: '🔖' },
    { path: '/template/list', title: '交易模板管理', icon: '📋' },
    { path: '/schedule/list', title: '定期交易管理', icon: '🔁' },
    { path: '/exchange_rate', title: '汇率查询与换算', icon: '💱' }
];

const currentPageLabel = computed<string>(() => {
    const found = quickNavItems.find(item => item.path === route.path);
    return found ? found.title : (assistant.pageTitle.value || '业务视图');
});

function navigateQuick(path: string): void {
    showQuickNav.value = false;
    router.push(path);
}

function openOverlay(tab?: SpotlightTab): void {
    if (tab) {
        activeOverlayTab.value = tab;
    }
    overlayOpen.value = true;
    overlayStore.bringAssistantToFront();
}

function closeOverlay(): void {
    overlayOpen.value = false;
}

function toggleOverlay(tab?: SpotlightTab): void {
    if (overlayOpen.value && (!tab || activeOverlayTab.value === tab)) {
        overlayOpen.value = false;
    } else {
        openOverlay(tab);
    }
}

function onChatSend(text: string, attachments?: ChatAttachment[]): void {
    const activeRules = userRules.activeRules.value;
    if (requestedMode.value !== 'auto' || (attachments && attachments.length > 0) || activeRules.length > 0) {
        assistant.sendWith(text, {
            ...(requestedMode.value !== 'auto' ? { mode: requestedMode.value } : {}),
            ...(attachments && attachments.length > 0 ? { attachments } : {}),
            ...(activeRules.length > 0 ? { userRules: activeRules } : {})
        });
    } else {
        assistant.send(text);
    }
}

function onAnswerAsk(text: string, questionId: string): void {
    const activeRules = userRules.activeRules.value;
    assistant.sendWith(text, {
        questionId,
        ...(activeRules.length > 0 ? { userRules: activeRules } : {})
    });
}

function runPrompt(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
        return;
    }

    if (isLocalConnected.value && assistant.wsStatus.value !== 'connected') {
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(trimmed).catch(() => undefined);
        }
        desktopPageStore.addToast('已复制指令到剪贴板，可直接粘贴发给本地 Agent');
        openOverlay('local');
        return;
    }

    openOverlay('chat');
    onChatSend(trimmed);
}

// Auto-collapse overlay when Agent navigates to a business page so the user sees the 100% full-screen stage
watch(() => route.fullPath, () => {
    showQuickNav.value = false;
    if (overlayOpen.value && !keepOverlayOpen.value && assistant.navigationSource.value === 'agent') {
        overlayOpen.value = false;
    }
});

// Keyboard shortcuts: Cmd+K / Ctrl+K toggles Spotlight overlay, Esc closes it
function onGlobalKeydown(e: KeyboardEvent): void {
    if (!showAIWorkspace.value) {
        return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleOverlay(defaultOverlayTab.value);
    } else if (e.key === 'Escape') {
        if (overlayOpen.value) {
            overlayOpen.value = false;
        }
        if (showQuickNav.value) {
            showQuickNav.value = false;
        }
    }
}

function onGlobalClick(): void {
    if (showQuickNav.value) {
        showQuickNav.value = false;
    }
}

onMounted(() => {
    window.addEventListener('keydown', onGlobalKeydown);
    window.addEventListener('click', onGlobalClick);
});

onUnmounted(() => {
    window.removeEventListener('keydown', onGlobalKeydown);
    window.removeEventListener('click', onGlobalClick);
});

provide(AI_WORKSPACE_KEY, {
    runPrompt,
    openOverlay,
    closeOverlay,
    returnToCommandHub,
    wsStatus: assistant.wsStatus,
    localMcpState: assistant.localMcpState,
    routes: assistant.routes,
    totalToolCount,
    isDarkTheme,
    toggleTheme
});

// Standard ezBookkeeping toast queue & session init
const toastQueue = computed<SnackbarMessage[]>({
    get: () => {
        const localizedToasts: SnackbarMessage[] = [];
        for (const toast of desktopPageStore.pendingToastQueue) {
            const snackbarMessage: SnackbarMessage = {
                text: '',
                style: 'z-index: 10050',
                onDismiss: () => {
                    desktopPageStore.removeShowingToast(toast.id);
                }
            };
            if (toast.type === 'message') {
                snackbarMessage.text = toast.options ? tt(toast.message, toast.options) : tt(toast.message);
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

initLocale(userStore.currentUserLanguage, settingsStore.appSettings.timeZone).then(localeDefaultSettings => {
    settingsStore.updateLocalizedDefaultSettings(localeDefaultSettings);
}).catch(error => {
    logger.error('failed to initialize locale', error);
});

setExpenseAndIncomeAmountColor(userStore.currentUserExpenseAmountColor, userStore.currentUserIncomeAmountColor);

if (isUserLogined() && (!settingsStore.appSettings.applicationLock || isUserUnlocked())) {
    tokensStore.refreshTokenAndRevokeOldToken().then(response => {
        const user = response.user;
        if (user) {
            setLanguage(user.language).then(localeDefaultSettings => {
                settingsStore.updateLocalizedDefaultSettings(localeDefaultSettings);
            }).catch(() => undefined);
            setExpenseAndIncomeAmountColor(user.expenseAmountColor, user.incomeAmountColor);
        }
        exchangeRatesStore.removeExpiredExchangeRates(true);
        exchangeRatesStore.autoUpdateExchangeRatesData();
    }).catch(error => {
        logger.error('failed to refresh token', error);
    });
}
</script>

<style>
/* ===== AI-Native Theme Tokens ===== */
.ai-mode-dark {
    --ai-bg: #070b14;
    --ai-surface: rgba(15, 23, 42, 0.82);
    --ai-surface-solid: #0f172a;
    --ai-border: rgba(148, 163, 184, 0.18);
    --ai-border-strong: rgba(56, 189, 248, 0.4);
    --ai-text: #f1f5f9;
    --ai-text-muted: #94a3b8;
    --ai-accent: #38bdf8;
    --ai-accent-2: #a855f7;
    --ai-accent-3: #34d399;

    --wa-bg: #0f172a;
    --wa-surface: #162033;
    --wa-panel-bg: #0f172a;
    --wa-head-bg: #131c2e;
    --wa-input-bar-bg: #131c2e;
    --wa-input-bg: #1e293b;
    --wa-assistant-bubble-bg: #1e293b;
    --wa-trace-bg: #162033;
    --wa-trace-text: #cbd5e1;
    --wa-code-bg: #0b1120;
    --wa-code-text: #e2e8f0;
    --wa-border: rgba(148, 163, 184, 0.22);
    --wa-border-light: rgba(148, 163, 184, 0.14);
    --wa-border-strong: rgba(56, 189, 248, 0.42);
    --wa-primary: #38bdf8;
    --wa-primary-contrast: #082f49;
    --wa-primary-soft: rgba(56, 189, 248, 0.16);
    --wa-text: #f1f5f9;
    --wa-text-strong: #f8fafc;
    --wa-text-secondary: #cbd5e1;
    --wa-text-muted: #94a3b8;
    --wa-warn: #fbbf24;
    --wa-warn-soft: rgba(245, 158, 11, 0.18);
    --wa-error-bg: rgba(239, 68, 68, 0.15);
    --wa-error-border: rgba(248, 113, 113, 0.4);
    --wa-error-text: #fca5a5;
    --wa-radius-lg: 18px;
}

.ai-mode-light {
    --ai-bg: #f4f7fb;
    --ai-surface: rgba(255, 255, 255, 0.88);
    --ai-surface-solid: #ffffff;
    --ai-border: rgba(15, 23, 42, 0.1);
    --ai-border-strong: rgba(14, 165, 233, 0.38);
    --ai-text: #0f172a;
    --ai-text-muted: #475569;
    --ai-accent: #0284c7;
    --ai-accent-2: #7c3aed;
    --ai-accent-3: #059669;

    --wa-bg: #ffffff;
    --wa-surface: #f8fafc;
    --wa-panel-bg: #ffffff;
    --wa-head-bg: #f8fafc;
    --wa-input-bar-bg: #ffffff;
    --wa-input-bg: #f1f5f9;
    --wa-assistant-bubble-bg: #f1f5f9;
    --wa-trace-bg: #f8fafc;
    --wa-trace-text: #475569;
    --wa-code-bg: #f1f5f9;
    --wa-code-text: #0f172a;
    --wa-border: rgba(15, 23, 42, 0.12);
    --wa-border-light: rgba(15, 23, 42, 0.08);
    --wa-border-strong: rgba(14, 165, 233, 0.38);
    --wa-primary: #0284c7;
    --wa-primary-contrast: #ffffff;
    --wa-primary-soft: rgba(2, 132, 199, 0.12);
    --wa-text: #0f172a;
    --wa-text-strong: #020617;
    --wa-text-secondary: #334155;
    --wa-text-muted: #64748b;
    --wa-radius-lg: 18px;
}

.ai-app-root {
    min-height: 100vh;
    background: var(--ai-bg) !important;
}

/* ===== Floating Minimal Top Bar ===== */
.ai-floating-topbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 56px;
    padding: 0 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 3000;
    background: linear-gradient(180deg, var(--ai-surface) 0%, transparent 100%);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--ai-border);
}

.ai-topbar-left,
.ai-topbar-right {
    display: flex;
    align-items: center;
    gap: 10px;
}

.ai-brand-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid var(--ai-border);
    background: var(--ai-surface);
    color: var(--ai-text);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.2s, transform 0.2s;
}

.ai-brand-pill:hover {
    border-color: var(--ai-border-strong);
    transform: translateY(-1px);
}

.ai-brand-orb {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--ai-accent), var(--ai-accent-2));
    box-shadow: 0 0 12px var(--ai-accent);
}

.ai-brand-text em {
    font-style: normal;
    background: linear-gradient(90deg, var(--ai-accent), var(--ai-accent-2));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.ai-topbar-sep {
    color: var(--ai-text-muted);
    opacity: 0.5;
}

.ai-back-hub-btn {
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid var(--ai-border-strong);
    background: rgba(56, 189, 248, 0.1);
    color: var(--ai-accent);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s, transform 0.15s;
}

.ai-back-hub-btn:hover {
    background: rgba(56, 189, 248, 0.2);
    transform: translateX(-2px);
}

.ai-current-page-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    color: var(--ai-text-muted);
    background: var(--ai-surface);
    border: 1px solid var(--ai-border);
}

.ai-chip-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--ai-text-muted);
}

.ai-chip-dot.is-agent {
    background: var(--ai-accent-3);
    box-shadow: 0 0 8px var(--ai-accent-3);
}

.ai-ghost-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 11px;
    border-radius: 999px;
    border: 1px solid var(--ai-border);
    background: var(--ai-surface);
    color: var(--ai-text);
    font-size: 12px;
    text-decoration: none;
    cursor: pointer;
    transition: border-color 0.2s, background 0.2s;
}

.ai-ghost-btn:hover {
    border-color: var(--ai-border-strong);
}

.ai-nav-dropdown-wrap {
    position: relative;
}

.ai-quick-nav-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    width: 220px;
    padding: 8px;
    border-radius: 14px;
    background: var(--ai-surface-solid);
    border: 1px solid var(--ai-border);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
    z-index: 1200;
}

.ai-quick-nav-title {
    font-size: 11px;
    color: var(--ai-text-muted);
    padding: 4px 8px 6px;
}

.ai-quick-nav-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 8px;
    border: none;
    background: transparent;
    color: var(--ai-text);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
}

.ai-quick-nav-item:hover,
.ai-quick-nav-item.active {
    background: rgba(56, 189, 248, 0.14);
    color: var(--ai-accent);
}

/* ===== 100% Full-Screen De-noised Stage ===== */
.ai-stage-shell {
    width: 100%;
    min-height: 100vh;
}

.ai-stage-shell.is-subpage {
    padding-top: 56px;
    padding-bottom: 84px;
}

/* Globally de-noise legacy top navbars in AI-Native mode */
.ai-stage-shell.is-subpage .layout-navbar {
    display: none !important;
}

.ai-stage-shell.is-subpage .layout-vertical-nav {
    top: 56px !important;
    height: calc(100vh - 56px) !important;
}

.ai-stage-shell.is-subpage .layout-vertical-nav > .nav-header {
    display: none !important;
}

.ai-stage-shell.is-subpage .layout-content-wrapper {
    padding-top: 12px !important;
}

/* ===== Bottom-Center AI Dynamic Island (灵动岛) ===== */
.ai-dynamic-island-wrap {
    position: fixed;
    left: 50%;
    bottom: 18px;
    transform: translateX(-50%);
    z-index: 3000;
    max-width: calc(100vw - 24px);
}

.ai-dynamic-island {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px 7px 14px;
    border-radius: 999px;
    background: var(--ai-surface-solid);
    border: 1px solid var(--ai-border);
    box-shadow: 0 12px 38px rgba(0, 0, 0, 0.36), 0 0 0 1px rgba(56, 189, 248, 0.08);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.ai-dynamic-island.mood-local {
    border-color: rgba(52, 211, 153, 0.45);
    box-shadow: 0 12px 38px rgba(0, 0, 0, 0.36), 0 0 22px rgba(52, 211, 153, 0.18);
}

.ai-dynamic-island.is-busy {
    border-color: rgba(56, 189, 248, 0.7);
    box-shadow: 0 12px 42px rgba(56, 189, 248, 0.28), 0 0 24px rgba(168, 85, 247, 0.22);
}

.ai-island-main {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: none;
    background: transparent;
    color: var(--ai-text);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    max-width: 58vw;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ai-island-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
}

.ai-island-dot.dot-idle {
    background: #64748b;
}

.ai-island-dot.dot-server {
    background: var(--ai-accent);
    box-shadow: 0 0 10px var(--ai-accent);
}

.ai-island-dot.dot-local {
    background: var(--ai-accent-3);
    box-shadow: 0 0 10px var(--ai-accent-3);
}

.ai-island-dot.dot-busy {
    background: var(--ai-accent-2);
    box-shadow: 0 0 12px var(--ai-accent-2);
    animation: ai-pulse 1.1s infinite ease-in-out;
}

@keyframes ai-pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.45); opacity: 0.65; }
}

.ai-island-ticker {
    color: var(--ai-text-muted);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ai-island-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.ai-island-chip {
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--ai-border);
    background: rgba(148, 163, 184, 0.1);
    color: var(--ai-text-muted);
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: all 0.2s;
}

.ai-island-chip.is-active,
.ai-island-chip:hover {
    border-color: rgba(52, 211, 153, 0.5);
    background: rgba(52, 211, 153, 0.16);
    color: var(--ai-accent-3);
}

.ai-island-kbd {
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--ai-border-strong);
    background: linear-gradient(135deg, rgba(56, 189, 248, 0.18), rgba(168, 85, 247, 0.18));
    color: var(--ai-text);
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
}

/* ===== Floating AI Command Window (⌘K) ===== */
.ai-spotlight-backdrop {
    position: fixed;
    inset: 0;
    pointer-events: none;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 72px 20px 96px;
}

.ai-spotlight-modal {
    pointer-events: auto;
    width: min(820px, 94vw);
    height: min(680px, 80vh);
    display: flex;
    flex-direction: column;
    border-radius: 22px;
    overflow: hidden;
    background: var(--ai-surface-solid);
    border: 1px solid var(--ai-border-strong);
    box-shadow: 0 32px 90px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.ai-spotlight-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--ai-border);
    background: var(--wa-head-bg);
}

.ai-spotlight-tabs {
    display: flex;
    align-items: center;
    gap: 6px;
}

.ai-stab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 10px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--ai-text-muted);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: all 0.18s;
}

.ai-stab:hover {
    color: var(--ai-text);
    background: rgba(148, 163, 184, 0.1);
}

.ai-stab.active {
    color: var(--ai-text);
    background: rgba(56, 189, 248, 0.14);
    border-color: var(--ai-border-strong);
}

.ai-stab-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #64748b;
}

.ai-stab-dot.ws-connected {
    background: var(--ai-accent-3);
}

.ai-stab-badge,
.ai-stab-count {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(52, 211, 153, 0.2);
    color: var(--ai-accent-3);
}

.ai-spotlight-header-right {
    display: flex;
    align-items: center;
    gap: 8px;
}

.ai-icon-btn {
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid var(--ai-border);
    background: transparent;
    color: var(--ai-text-muted);
    font-size: 12px;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
}

.ai-icon-btn.active,
.ai-icon-btn:hover {
    color: var(--ai-accent);
    border-color: var(--ai-border-strong);
}

.ai-close-btn {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    border: 1px solid var(--ai-border);
    background: transparent;
    color: var(--ai-text-muted);
    cursor: pointer;
}

.ai-close-btn:hover {
    color: var(--ai-text);
    background: rgba(239, 68, 68, 0.15);
}

.ai-spotlight-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.ai-spotlight-pane {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: auto;
}

.ai-rules-pane {
    padding: 18px 20px;
    gap: 14px;
}

.ai-rules-intro {
    font-size: 13px;
    color: var(--ai-text-muted);
    line-height: 1.6;
}

.ai-rule-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.ai-rule-input,
.ai-rule-textarea {
    width: 100%;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--ai-border);
    background: var(--wa-input-bg);
    color: var(--ai-text);
    font-size: 13px;
    outline: none;
}

.ai-rule-input:focus,
.ai-rule-textarea:focus {
    border-color: var(--ai-accent);
}

.ai-rule-form-actions {
    display: flex;
    justify-content: flex-end;
}

.ai-primary-btn {
    padding: 7px 16px;
    border-radius: 10px;
    border: none;
    background: linear-gradient(135deg, var(--ai-accent), var(--ai-accent-2));
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.ai-primary-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
}

.ai-rules-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.ai-rule-card {
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid var(--ai-border);
    background: var(--ai-surface);
}

.ai-rule-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
    color: var(--ai-text);
    font-size: 13px;
}

.ai-rule-card-btns {
    display: flex;
    gap: 6px;
}

.ai-mini-btn {
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid var(--ai-border);
    background: transparent;
    color: var(--ai-text-muted);
    font-size: 11px;
    cursor: pointer;
}

.ai-mini-btn.danger:hover {
    color: #f87171;
    border-color: rgba(248, 113, 113, 0.4);
}

.ai-rule-card-body {
    margin: 0;
    font-size: 12px;
    color: var(--ai-text-muted);
    white-space: pre-wrap;
}

.ai-rules-empty {
    text-align: center;
    padding: 28px;
    color: var(--ai-text-muted);
    font-size: 13px;
}

.ai-spotlight-fade-enter-active,
.ai-spotlight-fade-leave-active {
    transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.ai-spotlight-fade-enter-from,
.ai-spotlight-fade-leave-to {
    opacity: 0;
}

.ai-topbar-focus-pills {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: 8px;
}

.ai-focus-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--ai-border);
    background: var(--ai-surface);
    color: var(--ai-text-muted);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.ai-focus-chip.active {
    border-color: rgba(99, 102, 241, 0.65);
    background: rgba(99, 102, 241, 0.18);
    color: #a5b4fc;
    font-weight: 600;
}

.ai-focus-chip-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

.ai-focus-chip-x {
    font-size: 13px;
    line-height: 1;
    opacity: 0.7;
}

.ai-focus-chip-x:hover {
    opacity: 1;
    color: #f87171;
}
</style>
