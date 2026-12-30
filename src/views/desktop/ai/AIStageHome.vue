<template>
    <!-- @description AI 原生财务指挥台首页：全屏沉浸式极光画布，以 AI 意图引导为主、界面跳转为辅，展示实时财务脉搏与 3D 交互能力矩阵 -->
    <section
        ref="stageRef"
        class="ai-stage-home"
        @mousemove="onStageMouseMove"
    >
        <!-- Ambient Aurora + Dot Grid + Cursor Spotlight -->
        <div class="ai-aurora-layer" aria-hidden="true">
            <div class="ai-orb ai-orb-1"></div>
            <div class="ai-orb ai-orb-2"></div>
            <div class="ai-orb ai-orb-3"></div>
            <div class="ai-dot-grid"></div>
            <div class="ai-cursor-glow"></div>
        </div>

        <div class="ai-stage-content">
            <!-- Hero Section -->
            <div class="ai-hero">
                <div class="ai-hero-badge">
                    <span class="ai-badge-pulse"></span>
                    <span>WebAssistant Web-MCP · 10 语义页面 · {{ totalTools }} 业务工具 · read / auto / confirm 三档策略</span>
                </div>

                <h1 class="ai-hero-title">
                    说一句话，掌控你的<span class="ai-gradient-word">每一笔财务</span>
                </h1>

                <p class="ai-hero-subtitle">
                    告别层层菜单翻找——由 AI 实时驱动真实账本、图表与弹窗；只读自动查、批量可授权、关键写入由你确认。
                </p>

                <!-- Real-Time Financial Pulse Strip -->
                <div class="ai-pulse-strip">
                    <div class="ai-pulse-pill">
                        <span class="ai-pulse-label">本月支出</span>
                        <strong class="ai-pulse-value expense">{{ displayMonthExpense }}</strong>
                    </div>
                    <div class="ai-pulse-divider"></div>
                    <div class="ai-pulse-pill">
                        <span class="ai-pulse-label">本月收入</span>
                        <strong class="ai-pulse-value income">{{ displayMonthIncome }}</strong>
                    </div>
                    <div class="ai-pulse-divider"></div>
                    <div class="ai-pulse-pill">
                        <span class="ai-pulse-label">账户数</span>
                        <strong class="ai-pulse-value neutral">{{ visibleAccountCount }} 个</strong>
                    </div>
                    <div class="ai-pulse-divider"></div>
                    <div class="ai-pulse-pill">
                        <span class="ai-pulse-label">今日收支</span>
                        <strong class="ai-pulse-value neutral">{{ displayTodayExpense }}</strong>
                    </div>
                </div>

                <!-- Central Spotlight Command Input -->
                <form class="ai-command-bar" :class="{ focused: commandFocused }" @submit.prevent="submitHeroPrompt">
                    <span class="ai-command-spark">✦</span>
                    <input
                        v-model="promptInput"
                        class="ai-command-input"
                        type="text"
                        :placeholder="animatedPlaceholder"
                        @focus="commandFocused = true"
                        @blur="commandFocused = false"
                    />
                    <button type="submit" class="ai-command-submit" :disabled="!promptInput.trim()">
                        <span>执行</span>
                        <span class="ai-enter-key">⏎</span>
                    </button>
                </form>

                <!-- Quick Intent Pills -->
                <div class="ai-intent-chips">
                    <button
                        v-for="chip in quickIntents"
                        :key="chip.label"
                        type="button"
                        class="ai-intent-chip"
                        @click="triggerPrompt(chip.prompt)"
                    >
                        <span>{{ chip.icon }}</span>
                        <span>{{ chip.label }}</span>
                    </button>
                </div>
            </div>

            <!-- 3D Tilt Glassmorphic Bento Capability Matrix -->
            <div class="ai-bento-grid">
                <article
                    v-for="(card, index) in capabilityCards"
                    :key="card.id"
                    class="ai-bento-card"
                    :style="getCardStyle(card.id, index)"
                    @mousemove="(e) => onCardMouseMove(card.id, e)"
                    @mouseleave="() => onCardMouseLeave(card.id)"
                    @click="triggerPrompt(card.prompt)"
                >
                    <div class="ai-bento-glow"></div>
                    <div class="ai-bento-head">
                        <div class="ai-bento-icon-wrap" :style="{ '--card-accent': card.accent }">
                            <span>{{ card.icon }}</span>
                        </div>
                        <div class="ai-bento-policies">
                            <span
                                v-for="p in card.policies"
                                :key="p.key"
                                class="ai-policy-tag"
                                :class="`policy-${p.key}`"
                            >
                                {{ p.label }}
                            </span>
                        </div>
                        <button
                            type="button"
                            class="ai-bento-jump"
                            :title="`直接进入「${card.title}」`"
                            @click.stop="goToPage(card.path)"
                        >
                            ↗
                        </button>
                    </div>

                    <h3 class="ai-bento-title">{{ card.title }}</h3>
                    <p class="ai-bento-desc">{{ card.desc }}</p>

                    <div class="ai-bento-footer">
                        <span class="ai-bento-metric">{{ card.metric }}</span>
                        <span class="ai-bento-cta">AI 引导 →</span>
                    </div>
                </article>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { ref, reactive, computed, inject, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';

import { useI18n } from '@/locales/helpers.ts';
import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionTemplatesStore } from '@/stores/transactionTemplate.ts';
import { useOverviewStore } from '@/stores/overview.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { isUserLogined, isUserUnlocked } from '@/lib/userstate.ts';

import { AI_WORKSPACE_KEY } from './aiWorkspaceContext.ts';

const router = useRouter();
const workspace = inject(AI_WORKSPACE_KEY, null);

const { formatAmountToWesternArabicNumeralsWithoutDigitGrouping } = useI18n();
const userStore = useUserStore();
const accountsStore = useAccountsStore();
const categoriesStore = useTransactionCategoriesStore();
const templatesStore = useTransactionTemplatesStore();
const overviewStore = useOverviewStore();
const desktopPageStore = useDesktopPageStore();

const stageRef = ref<HTMLElement | null>(null);
const promptInput = ref<string>('');
const commandFocused = ref<boolean>(false);

// Typewriter rotating placeholders
const placeholderPool = [
    '帮我自动记一笔今天午饭 35 元（微信零钱）…',
    '查询本月大于 200 元的所有支出账单…',
    '切换到今年每月的收支趋势图并分析哪个月花最多…',
    '帮我查一下 100 美元等于多少人民币…',
    '打开洞察探索页，切到数据表看看近 30 天流水…'
];
const placeholderIdx = ref<number>(0);
const animatedPlaceholder = computed<string>(() => placeholderPool[placeholderIdx.value] || placeholderPool[0]!);
let placeholderTimer: ReturnType<typeof setInterval> | null = null;

// Cursor spotlight on stage
function onStageMouseMove(e: MouseEvent): void {
    const el = stageRef.value;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--stage-mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--stage-my', `${e.clientY - rect.top}px`);
}

// 3D Tilt + spotlight per card
interface CardTransform {
    rx: number;
    ry: number;
    mx: number;
    my: number;
    active: boolean;
}

const cardStates = reactive<Record<string, CardTransform>>({});

function onCardMouseMove(id: string, e: MouseEvent): void {
    const target = e.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = (x / rect.width) - 0.5;
    const py = (y / rect.height) - 0.5;

    cardStates[id] = {
        rx: Number((-py * 8).toFixed(2)),
        ry: Number((px * 10).toFixed(2)),
        mx: Math.round(x),
        my: Math.round(y),
        active: true
    };
}

function onCardMouseLeave(id: string): void {
    cardStates[id] = { rx: 0, ry: 0, mx: 160, my: 100, active: false };
}

function getCardStyle(id: string, index: number): Record<string, string> {
    const st = cardStates[id];
    const transform = st && st.active
        ? `perspective(900px) rotateX(${st.rx}deg) rotateY(${st.ry}deg) translateY(-4px)`
        : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';

    return {
        transform,
        '--card-mx': `${st?.mx ?? 160}px`,
        '--card-my': `${st?.my ?? 100}px`,
        '--delay': `${index * 60}ms`
    };
}

// Live metrics from Pinia stores
const currency = computed<string>(() => userStore.currentUserDefaultCurrency || 'CNY');
const currencySymbol = computed<string>(() => (currency.value === 'CNY' ? '¥' : `${currency.value} `));

function formatMoney(val?: BigDecimal): string {
    if (!val) return `${currencySymbol.value}0.00`;
    return `${currencySymbol.value}${formatAmountToWesternArabicNumeralsWithoutDigitGrouping(val, currency.value)}`;
}

const displayMonthExpense = computed<string>(() => {
    const m = overviewStore.transactionOverview.thisMonth;
    return m?.valid ? formatMoney(m.expenseAmount) : '加载中…';
});

const displayMonthIncome = computed<string>(() => {
    const m = overviewStore.transactionOverview.thisMonth;
    return m?.valid ? formatMoney(m.incomeAmount) : '加载中…';
});

const displayTodayExpense = computed<string>(() => {
    const t = overviewStore.transactionOverview.today;
    return t?.valid ? formatMoney(t.expenseAmount) : `${currencySymbol.value}0.00`;
});

const visibleAccountCount = computed<number>(() => accountsStore.allPlainAccounts.filter(a => !a.hidden && a.type === 1).length);
const templateCount = computed<number>(() => templatesStore.allVisibleNormalTemplatesCount);
const totalTools = computed<number>(() => workspace?.totalToolCount.value ?? 35);

const quickIntents = [
    { icon: '⚡', label: '自动记一笔午饭 35 元', prompt: '帮我自动记一笔今天午饭 35 元（微信零钱）' },
    { icon: '🔎', label: '查本月大额支出', prompt: '帮我筛选本月大于 200 元的支出账单' },
    { icon: '📈', label: '今年月度趋势', prompt: '切换到今年每月的收支趋势图并总结趋势' },
    { icon: '🏦', label: '资产与账户汇总', prompt: '看看我现在的净资产、总资产和各账户余额' },
    { icon: '💱', label: '美元汇率换算', prompt: '帮我查一下 100 美元等于多少人民币' }
];

const capabilityCards = computed(() => [
    {
        id: 'transactions',
        icon: '⚡',
        accent: '#38bdf8',
        title: '一句话记账 & 智能查账',
        desc: '支持「自动入账」与「预填弹窗人工确认」双策略，以及按时间、分类、账户和金额区间精准筛账。',
        metric: `本月支出 ${displayMonthExpense.value}`,
        path: '/transaction/list',
        prompt: '帮我打开交易列表，顺便准备一笔今天午饭 35 元的支出预填弹窗',
        policies: [
            { key: 'auto', label: '自动' },
            { key: 'confirm', label: '需确认' },
            { key: 'read', label: '只读' }
        ]
    },
    {
        id: 'statistics',
        icon: '📊',
        accent: '#a855f7',
        title: '统计图表 & 趋势洞察',
        desc: '一句话切换分类占比饼图、月度收支趋势或资产走势，并直接让 AI 帮你解读花钱大头。',
        metric: `本月收入 ${displayMonthIncome.value}`,
        path: '/statistics/transaction',
        prompt: '跳转到统计分析页，切换到今年每月的收支趋势图并告诉我主要结论',
        policies: [{ key: 'read', label: '只读' }]
    },
    {
        id: 'insights',
        icon: '🔭',
        accent: '#ec4899',
        title: '多维洞察探索',
        desc: '自由在查询条件、数据表与自定义图表间切换，按时间段下钻探索任意维度流水。',
        metric: '查询 · 数据表 · 图表',
        path: '/insights/explorer',
        prompt: '打开洞察探索页面，切换到数据表视图看看最近 30 天的交易明细',
        policies: [
            { key: 'read', label: '只读' },
            { key: 'confirm', label: '需确认' }
        ]
    },
    {
        id: 'accounts',
        icon: '🏦',
        accent: '#34d399',
        title: '账户全景 & 对账单',
        desc: '随时汇总净资产、总资产与负债分布，一键打开指定账户对账单或预填新建账户。',
        metric: `${visibleAccountCount.value} 个活跃账户`,
        path: '/account/list',
        prompt: '跳转到账户管理页，汇总我的净资产和所有账户余额',
        policies: [
            { key: 'read', label: '只读' },
            { key: 'confirm', label: '需确认' }
        ]
    },
    {
        id: 'schedules',
        icon: '🔁',
        accent: '#f59e0b',
        title: '定期交易 & 记账模板',
        desc: '把房租、订阅费、每日咖啡交由 AI 预填周期规则与快捷模板，人工核对保存即可。',
        metric: `${templateCount.value} 个常用模板`,
        path: '/schedule/list',
        prompt: '查看我当前的定期交易任务，顺便帮我准备一个每月房租 3500 元的定期支出预填',
        policies: [
            { key: 'read', label: '只读' },
            { key: 'confirm', label: '需确认' }
        ]
    },
    {
        id: 'rates',
        icon: '💱',
        accent: '#06b6d4',
        title: '实时汇率 & 分类标签治理',
        desc: '外币实时换算、多币种汇率查询，以及快速整理收支分类与自定义标签分组。',
        metric: '多币种实时汇率',
        path: '/exchange_rate',
        prompt: '跳转到汇率查询页，帮我查一下今天 100 美元和 10000 日元分别折合多少人民币',
        policies: [{ key: 'read', label: '只读' }]
    }
]);

function triggerPrompt(text: string): void {
    if (workspace) {
        workspace.runPrompt(text);
    }
}

function submitHeroPrompt(): void {
    const text = promptInput.value.trim();
    if (!text) return;
    promptInput.value = '';
    triggerPrompt(text);
}

function goToPage(path: string): void {
    router.push(path);
}

function reload(force: boolean): void {
    Promise.all([
        accountsStore.loadAllAccounts({ force: false }),
        categoriesStore.loadAllCategories({ force: false }),
        templatesStore.loadAllNormalTemplates({ force: false }),
        overviewStore.loadTransactionOverview({ force, months: 1 })
    ]).then(() => {
        if (force) {
            desktopPageStore.addToast('Data has been updated');
        }
    }).catch(() => undefined);
}

onMounted(() => {
    if (isUserLogined() && isUserUnlocked()) {
        reload(false);
    }
    placeholderTimer = setInterval(() => {
        placeholderIdx.value = (placeholderIdx.value + 1) % placeholderPool.length;
    }, 3600);
});

onUnmounted(() => {
    if (placeholderTimer) {
        clearInterval(placeholderTimer);
    }
});

/** 强制刷新总览首页的所有财务汇总数据 */
function refreshOverview() {
    reload(true);
    return { refreshed: true };
}

/** 获取总览首页的收支汇总（今日、本周、本月、上月、本年的总收入与总支出） */
function getOverviewSummary() {
    const cur = userStore.currentUserDefaultCurrency;
    const overview = overviewStore.transactionOverview;
    const formatPeriod = (item?: { valid: boolean; incomeAmount: BigDecimal; expenseAmount: BigDecimal }) => {
        if (!item || !item.valid) return null;
        return {
            income: formatAmountToWesternArabicNumeralsWithoutDigitGrouping(item.incomeAmount, cur),
            expense: formatAmountToWesternArabicNumeralsWithoutDigitGrouping(item.expenseAmount, cur)
        };
    };

    return {
        currency: cur,
        today: formatPeriod(overview.today),
        thisWeek: formatPeriod(overview.thisWeek),
        thisMonth: formatPeriod(overview.thisMonth),
        lastMonth: formatPeriod(overview.lastMonth),
        thisYear: formatPeriod(overview.thisYear)
    };
}

defineExpose({
    refreshOverview,
    getOverviewSummary
});
</script>

<style scoped>
.ai-stage-home {
    position: relative;
    min-height: 100vh;
    width: 100%;
    overflow: hidden;
    padding: 86px 24px 108px;
    display: flex;
    flex-direction: column;
    align-items: center;
    --stage-mx: 50%;
    --stage-my: 25%;
}

/* ===== Ambient Aurora & Dot Grid ===== */
.ai-aurora-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 0;
}

.ai-orb {
    position: absolute;
    border-radius: 50%;
    filter: blur(110px);
    opacity: 0.32;
    animation: ai-float 16s infinite ease-in-out alternate;
}

.ai-orb-1 {
    width: 520px;
    height: 520px;
    top: -120px;
    left: 10%;
    background: radial-gradient(circle, #38bdf8 0%, transparent 70%);
}

.ai-orb-2 {
    width: 560px;
    height: 560px;
    top: 18%;
    right: 6%;
    background: radial-gradient(circle, #a855f7 0%, transparent 70%);
    animation-delay: -5s;
}

.ai-orb-3 {
    width: 440px;
    height: 440px;
    bottom: -100px;
    left: 38%;
    background: radial-gradient(circle, #34d399 0%, transparent 70%);
    animation-delay: -9s;
}

@keyframes ai-float {
    0% { transform: translate3d(0, 0, 0) scale(1); }
    100% { transform: translate3d(35px, -28px, 0) scale(1.08); }
}

.ai-dot-grid {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px);
    background-size: 28px 28px;
    mask-image: radial-gradient(ellipse 75% 70% at 50% 35%, #000 35%, transparent 100%);
    -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 35%, #000 35%, transparent 100%);
}

.ai-cursor-glow {
    position: absolute;
    inset: 0;
    background: radial-gradient(480px circle at var(--stage-mx) var(--stage-my), rgba(56, 189, 248, 0.13), transparent 65%);
}

/* ===== Main Content Container ===== */
.ai-stage-content {
    position: relative;
    z-index: 1;
    width: min(1160px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 36px;
}

/* ===== Hero ===== */
.ai-hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    max-width: 820px;
    width: 100%;
    animation: ai-rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes ai-rise {
    from { opacity: 0; transform: translateY(18px); }
    to { opacity: 1; transform: translateY(0); }
}

.ai-hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    color: var(--ai-text-muted);
    background: var(--ai-surface);
    border: 1px solid var(--ai-border);
    backdrop-filter: blur(12px);
    margin-bottom: 18px;
}

.ai-badge-pulse {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--ai-accent-3);
    box-shadow: 0 0 10px var(--ai-accent-3);
}

.ai-hero-title {
    font-size: clamp(2rem, 4.2vw, 3.35rem);
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.03em;
    color: var(--ai-text);
    margin: 0 0 14px;
}

.ai-gradient-word {
    background: linear-gradient(110deg, #38bdf8 0%, #a855f7 52%, #34d399 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.ai-hero-subtitle {
    font-size: 15px;
    line-height: 1.65;
    color: var(--ai-text-muted);
    margin: 0 0 22px;
    max-width: 640px;
}

/* ===== Financial Pulse Strip ===== */
.ai-pulse-strip {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 10px 20px;
    border-radius: 16px;
    background: var(--ai-surface);
    border: 1px solid var(--ai-border);
    backdrop-filter: blur(14px);
    margin-bottom: 24px;
}

.ai-pulse-pill {
    display: flex;
    align-items: baseline;
    gap: 8px;
}

.ai-pulse-label {
    font-size: 12px;
    color: var(--ai-text-muted);
}

.ai-pulse-value {
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}

.ai-pulse-value.expense {
    color: #fb7185;
}

.ai-pulse-value.income {
    color: #34d399;
}

.ai-pulse-value.neutral {
    color: var(--ai-text);
}

.ai-pulse-divider {
    width: 1px;
    height: 16px;
    background: var(--ai-border);
}

/* ===== Central Spotlight Command Bar ===== */
.ai-command-bar {
    width: min(720px, 100%);
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px 8px 18px;
    border-radius: 18px;
    background: var(--ai-surface);
    border: 1px solid var(--ai-border);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.24);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    transition: border-color 0.22s, box-shadow 0.22s, transform 0.22s;
}

.ai-command-bar.focused {
    border-color: var(--ai-accent);
    box-shadow: 0 20px 54px rgba(56, 189, 248, 0.22), 0 0 0 3px rgba(56, 189, 248, 0.14);
    transform: translateY(-1px);
}

.ai-command-spark {
    font-size: 18px;
    background: linear-gradient(135deg, #38bdf8, #a855f7);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.ai-command-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--ai-text);
    font-size: 15px;
    padding: 8px 0;
}

.ai-command-input::placeholder {
    color: var(--ai-text-muted);
    opacity: 0.8;
}

.ai-command-submit {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 9px 16px;
    border-radius: 12px;
    border: none;
    background: linear-gradient(135deg, #38bdf8 0%, #8b5cf6 100%);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.2s, transform 0.15s;
}

.ai-command-submit:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.ai-command-submit:not(:disabled):hover {
    transform: scale(1.03);
}

.ai-enter-key {
    font-size: 11px;
    opacity: 0.85;
}

/* ===== Quick Intent Chips ===== */
.ai-intent-chips {
    margin-top: 14px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
}

.ai-intent-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid var(--ai-border);
    background: var(--ai-surface);
    color: var(--ai-text-muted);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.2s;
}

.ai-intent-chip:hover {
    color: var(--ai-text);
    border-color: var(--ai-border-strong);
    background: rgba(56, 189, 248, 0.12);
    transform: translateY(-1px);
}

/* ===== 3D Bento Capability Grid ===== */
.ai-bento-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
}

@media (max-width: 960px) {
    .ai-bento-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 640px) {
    .ai-bento-grid {
        grid-template-columns: 1fr;
    }
}

.ai-bento-card {
    position: relative;
    padding: 20px;
    border-radius: 20px;
    background: var(--ai-surface);
    border: 1px solid var(--ai-border);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    cursor: pointer;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: transform 0.16s ease-out, border-color 0.25s, box-shadow 0.25s;
    animation: ai-rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) var(--delay, 0ms) both;
}

.ai-bento-card:hover {
    border-color: var(--ai-border-strong);
    box-shadow: 0 22px 48px rgba(0, 0, 0, 0.28);
}

.ai-bento-glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.25s;
    background: radial-gradient(280px circle at var(--card-mx, 50%) var(--card-my, 50%), rgba(56, 189, 248, 0.18), transparent 68%);
}

.ai-bento-card:hover .ai-bento-glow {
    opacity: 1;
}

.ai-bento-head {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
}

.ai-bento-icon-wrap {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    background: color-mix(in srgb, var(--card-accent, #38bdf8) 18%, transparent);
    border: 1px solid color-mix(in srgb, var(--card-accent, #38bdf8) 40%, transparent);
}

.ai-bento-policies {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-right: auto;
}

.ai-policy-tag {
    font-size: 10px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
}

.ai-policy-tag.policy-read {
    background: rgba(56, 189, 248, 0.15);
    color: #38bdf8;
}

.ai-policy-tag.policy-auto {
    background: rgba(52, 211, 153, 0.16);
    color: #34d399;
}

.ai-policy-tag.policy-confirm {
    background: rgba(245, 158, 11, 0.18);
    color: #fbbf24;
}

.ai-bento-jump {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    border: 1px solid var(--ai-border);
    background: transparent;
    color: var(--ai-text-muted);
    font-size: 13px;
    cursor: pointer;
    transition: all 0.18s;
}

.ai-bento-jump:hover {
    color: var(--ai-text);
    border-color: var(--ai-border-strong);
    background: rgba(56, 189, 248, 0.14);
}

.ai-bento-title {
    position: relative;
    z-index: 1;
    margin: 4px 0 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--ai-text);
}

.ai-bento-desc {
    position: relative;
    z-index: 1;
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: var(--ai-text-muted);
    flex: 1;
}

.ai-bento-footer {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 10px;
    margin-top: 4px;
    border-top: 1px solid var(--ai-border);
    font-size: 12px;
}

.ai-bento-metric {
    color: var(--ai-text);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}

.ai-bento-cta {
    color: var(--ai-accent);
    font-weight: 600;
    transition: transform 0.18s;
}

.ai-bento-card:hover .ai-bento-cta {
    transform: translateX(3px);
}
</style>
