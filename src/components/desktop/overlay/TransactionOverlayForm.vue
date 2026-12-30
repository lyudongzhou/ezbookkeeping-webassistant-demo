<template>
    <div class="tx-ov-form">
        <div v-if="loading" class="tx-ov-loading">
            <span class="tx-ov-spinner"></span>
            <span>正在加载交易数据…</span>
        </div>

        <div v-else-if="loadError" class="tx-ov-error">
            <span>{{ loadError }}</span>
        </div>

        <!-- DETAIL VIEW MODE -->
        <template v-else-if="activeMode === 'detail' && loadedTx">
            <div class="tx-ov-hero" :class="`type-${form.type}`">
                <div class="tx-ov-type-badge">{{ typeLabel(form.type) }}</div>
                <div class="tx-ov-amount-display">
                    {{ form.type === 'expense' ? '-' : form.type === 'income' ? '+' : '' }}¥{{ Number(form.amount || 0).toFixed(2) }}
                </div>
                <div class="tx-ov-date-sub">{{ form.date || '—' }}</div>
            </div>

            <div class="tx-ov-meta-grid">
                <div class="tx-ov-meta-item">
                    <span class="tx-ov-meta-label">分类</span>
                    <span class="tx-ov-meta-value">{{ selectedCategoryName || '未分类' }}</span>
                </div>
                <div class="tx-ov-meta-item">
                    <span class="tx-ov-meta-label">{{ form.type === 'transfer' ? '转出账户' : '账户' }}</span>
                    <span class="tx-ov-meta-value">{{ selectedAccountName || '未选择' }}</span>
                </div>
                <div v-if="form.type === 'transfer'" class="tx-ov-meta-item">
                    <span class="tx-ov-meta-label">转入账户</span>
                    <span class="tx-ov-meta-value">{{ selectedDestAccountName || '未选择' }}</span>
                </div>
                <div class="tx-ov-meta-item">
                    <span class="tx-ov-meta-label">标签</span>
                    <div class="tx-ov-tags">
                        <span v-for="t in selectedTagNames" :key="t" class="tx-ov-tag-pill">#{{ t }}</span>
                        <span v-if="!selectedTagNames.length" class="tx-ov-muted">无</span>
                    </div>
                </div>
                <div class="tx-ov-meta-item full">
                    <span class="tx-ov-meta-label">备注</span>
                    <span class="tx-ov-meta-value">{{ form.comment || '无备注' }}</span>
                </div>
            </div>

            <div class="tx-ov-actions">
                <button type="button" class="tx-ov-btn danger-ghost" @click="switchToDelete">
                    删除此交易
                </button>
                <div class="tx-ov-actions-right">
                    <button type="button" class="tx-ov-btn ghost" @click="closeSelf">关闭</button>
                    <button type="button" class="tx-ov-btn primary" @click="switchToEdit">
                        编辑交易
                    </button>
                </div>
            </div>
        </template>

        <!-- ADD / EDIT FORM MODE -->
        <template v-else>
            <!-- Diff Banner when editing an existing transaction with AI prefilled changes -->
            <div v-if="activeMode === 'edit' && diffItems.length" class="tx-ov-diff-banner">
                <div class="tx-ov-diff-title">AI 已为你预填以下变更（核对后点击保存）：</div>
                <div v-for="diff in diffItems" :key="diff.label" class="tx-ov-diff-row">
                    <span class="tx-ov-diff-label">{{ diff.label }}</span>
                    <span class="tx-ov-diff-old">{{ diff.before }}</span>
                    <span class="tx-ov-diff-arrow">→</span>
                    <span class="tx-ov-diff-new">{{ diff.after }}</span>
                </div>
            </div>

            <!-- Type Segmented Control -->
            <div class="tx-ov-segment">
                <button
                    v-for="opt in typeOptions"
                    :key="opt.value"
                    type="button"
                    class="tx-ov-seg-btn"
                    :class="[`seg-${opt.value}`, { active: form.type === opt.value }]"
                    :disabled="activeMode === 'edit' && loadedTx?.type === 1"
                    @click="onTypeChange(opt.value)"
                >
                    {{ opt.label }}
                </button>
            </div>

            <div class="tx-ov-fields">
                <label class="tx-ov-field">
                    <span>金额（元）</span>
                    <input
                        v-model.number="form.amount"
                        type="number"
                        step="0.01"
                        min="0"
                        class="tx-ov-input tx-ov-input-amount"
                        placeholder="0.00"
                    />
                </label>

                <div class="tx-ov-row-2">
                    <label class="tx-ov-field">
                        <span>{{ form.type === 'transfer' ? '转出账户' : '账户' }}</span>
                        <select v-model="form.accountId" class="tx-ov-select">
                            <option value="">请选择账户</option>
                            <option v-for="acc in accountOptions" :key="acc.id" :value="acc.id">
                                {{ acc.name }}
                            </option>
                        </select>
                    </label>

                    <label v-if="form.type === 'transfer'" class="tx-ov-field">
                        <span>转入账户</span>
                        <select v-model="form.destinationAccountId" class="tx-ov-select">
                            <option value="">请选择目标账户</option>
                            <option v-for="acc in accountOptions" :key="acc.id" :value="acc.id">
                                {{ acc.name }}
                            </option>
                        </select>
                    </label>

                    <label v-else class="tx-ov-field">
                        <span>分类</span>
                        <select v-model="form.categoryId" class="tx-ov-select">
                            <option value="">请选择分类</option>
                            <option v-for="cat in categoryOptions" :key="cat.id" :value="cat.id">
                                {{ cat.label }}
                            </option>
                        </select>
                    </label>
                </div>

                <label v-if="form.type === 'transfer'" class="tx-ov-field">
                    <span>转账分类</span>
                    <select v-model="form.categoryId" class="tx-ov-select">
                        <option value="">请选择分类</option>
                        <option v-for="cat in categoryOptions" :key="cat.id" :value="cat.id">
                            {{ cat.label }}
                        </option>
                    </select>
                </label>

                <label class="tx-ov-field">
                    <span>交易时间</span>
                    <input
                        v-model="form.date"
                        type="text"
                        class="tx-ov-input"
                        placeholder="YYYY-MM-DD HH:mm"
                    />
                </label>

                <div class="tx-ov-field">
                    <span>标签</span>
                    <div class="tx-ov-tag-picker">
                        <button
                            v-for="tag in tagOptions"
                            :key="tag.id"
                            type="button"
                            class="tx-ov-tag-chip"
                            :class="{ selected: form.tagIds.includes(tag.id) }"
                            @click="toggleTag(tag.id)"
                        >
                            #{{ tag.name }}
                        </button>
                        <span v-if="!tagOptions.length" class="tx-ov-muted">暂无可用标签</span>
                    </div>
                </div>

                <label class="tx-ov-field">
                    <span>备注</span>
                    <textarea
                        v-model="form.comment"
                        rows="2"
                        class="tx-ov-textarea"
                        placeholder="填写备注说明…"
                    ></textarea>
                </label>
            </div>

            <div v-if="submitError" class="tx-ov-error inline">{{ submitError }}</div>

            <div class="tx-ov-actions">
                <button
                    v-if="activeMode === 'edit' && loadedTx"
                    type="button"
                    class="tx-ov-btn danger-ghost"
                    :disabled="submitting"
                    @click="switchToDelete"
                >
                    删除
                </button>
                <span v-else></span>

                <div class="tx-ov-actions-right">
                    <button type="button" class="tx-ov-btn ghost" :disabled="submitting" @click="closeSelf">
                        取消
                    </button>
                    <button type="button" class="tx-ov-btn primary" :disabled="submitting" @click="handleSubmit">
                        {{ submitting ? '保存中…' : activeMode === 'edit' ? '确认保存修改' : '确认记账' }}
                    </button>
                </div>
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { TransactionType } from '@/core/transaction.ts';
import { transactionTypeToCategoryType } from '@/lib/category.ts';
import { getCurrentUnixTime, getTimezoneOffsetMinutes } from '@/lib/datetime.ts';
import { Transaction } from '@/models/transaction.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionTagsStore } from '@/stores/transactionTag.ts';
import { useTransactionsStore } from '@/stores/transaction.ts';
import { useUserStore } from '@/stores/user.ts';
import { useSettingsStore } from '@/stores/setting.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import { closeOverlay, openOverlay } from '@/stores/overlay.ts';

type TxKind = 'expense' | 'income' | 'transfer';

const props = defineProps<{
    overlayId: string;
    overlayType: string;
    state: Record<string, unknown>;
}>();

const accountsStore = useAccountsStore();
const categoriesStore = useTransactionCategoriesStore();
const tagsStore = useTransactionTagsStore();
const transactionsStore = useTransactionsStore();
const userStore = useUserStore();
const settingsStore = useSettingsStore();
const desktopPageStore = useDesktopPageStore();

const loading = ref<boolean>(false);
const submitting = ref<boolean>(false);
const loadError = ref<string>('');
const submitError = ref<string>('');
const loadedTx = ref<Transaction | null>(null);

const localModeOverride = ref<'detail' | 'edit' | 'add' | null>(null);

const activeMode = computed<'detail' | 'edit' | 'add'>(() => {
    if (localModeOverride.value) return localModeOverride.value;
    const explicit = props.state['mode'];
    if (explicit === 'detail' || explicit === 'edit' || explicit === 'add') return explicit;
    if (props.overlayType === 'tx-detail') return 'detail';
    if (props.overlayType === 'tx-edit' || props.state['transactionId']) return 'edit';
    return 'add';
});

const typeOptions: Array<{ value: TxKind; label: string }> = [
    { value: 'expense', label: '支出' },
    { value: 'income', label: '收入' },
    { value: 'transfer', label: '转账' }
];

const form = reactive<{
    type: TxKind;
    amount: number | undefined;
    accountId: string;
    destinationAccountId: string;
    categoryId: string;
    tagIds: string[];
    comment: string;
    date: string;
}>({
    type: 'expense',
    amount: undefined,
    accountId: '',
    destinationAccountId: '',
    categoryId: '',
    tagIds: [],
    comment: '',
    date: formatLocalDateTime(getCurrentUnixTime(), getTimezoneOffsetMinutes(getCurrentUnixTime()))
});

function formatLocalDateTime(unixTime: number, utcOffsetMinutes: number): string {
    if (!unixTime) return '';
    return new Date((unixTime + utcOffsetMinutes * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');
}

function txTypeNumberToKind(t: number): TxKind {
    if (t === TransactionType.Income) return 'income';
    if (t === TransactionType.Transfer) return 'transfer';
    return 'expense';
}

function kindToTxTypeNumber(kind: TxKind): number {
    if (kind === 'income') return TransactionType.Income;
    if (kind === 'transfer') return TransactionType.Transfer;
    return TransactionType.Expense;
}

function typeLabel(kind: TxKind): string {
    if (kind === 'income') return '收入';
    if (kind === 'transfer') return '转账';
    return '支出';
}

const accountOptions = computed(() => {
    const list: Array<{ id: string; name: string }> = [];
    for (const acc of accountsStore.allAccounts) {
        if (acc.hidden) continue;
        if (acc.subAccounts && acc.subAccounts.length > 0) {
            for (const sub of acc.subAccounts) {
                if (!sub.hidden) {
                    list.push({ id: sub.id, name: `${acc.name} / ${sub.name}` });
                }
            }
        } else {
            list.push({ id: acc.id, name: acc.name });
        }
    }
    return list;
});

const categoryOptions = computed(() => {
    const catType = transactionTypeToCategoryType(kindToTxTypeNumber(form.type));
    const primaries = catType ? (categoriesStore.allTransactionCategories[catType] || []) : [];
    const list: Array<{ id: string; name: string; label: string }> = [];
    for (const p of primaries) {
        if (p.hidden) continue;
        for (const s of (p.subCategories || [])) {
            if (!s.hidden) {
                list.push({ id: s.id, name: s.name, label: `${p.name} / ${s.name}` });
            }
        }
    }
    return list;
});

const tagOptions = computed(() => {
    return Object.values(tagsStore.allTransactionTagsMap).filter(t => !t.hidden);
});

const selectedAccountName = computed(() => accountsStore.allAccountsMap[form.accountId]?.name || '');
const selectedDestAccountName = computed(() => accountsStore.allAccountsMap[form.destinationAccountId]?.name || '');
const selectedCategoryName = computed(() => categoriesStore.allTransactionCategoriesMap[form.categoryId]?.name || '');
const selectedTagNames = computed(() =>
    form.tagIds.map(id => tagsStore.allTransactionTagsMap[id]?.name).filter((n): n is string => !!n)
);

function findAccountIdByName(name?: unknown): string {
    if (typeof name !== 'string' || !name.trim()) return '';
    const kw = name.trim().toLowerCase();
    const exact = accountOptions.value.find(a => a.name.toLowerCase() === kw);
    if (exact) return exact.id;
    const partial = accountOptions.value.find(a => a.name.toLowerCase().includes(kw));
    return partial?.id || '';
}

function findCategoryIdByName(name?: unknown, kind?: TxKind): string {
    if (typeof name !== 'string' || !name.trim()) return '';
    const kw = name.trim().toLowerCase();
    const targetKind = kind || form.type;
    const catType = transactionTypeToCategoryType(kindToTxTypeNumber(targetKind));
    const primaries = catType ? (categoriesStore.allTransactionCategories[catType] || []) : [];
    const subs: Array<{ id: string; name: string; parent: string }> = [];
    for (const p of primaries) {
        if (p.hidden) continue;
        for (const s of (p.subCategories || [])) {
            if (!s.hidden) subs.push({ id: s.id, name: s.name, parent: p.name });
        }
    }
    const exact = subs.find(s => s.name.toLowerCase() === kw);
    if (exact) return exact.id;
    const partial = subs.find(s => s.name.toLowerCase().includes(kw) || s.parent.toLowerCase().includes(kw));
    return partial?.id || '';
}

function findTagIdsByNames(names?: unknown): string[] {
    if (!Array.isArray(names)) return [];
    const ids: string[] = [];
    for (const raw of names) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const kw = raw.trim().toLowerCase();
        const found = tagOptions.value.find(t => t.name.toLowerCase() === kw)
            || tagOptions.value.find(t => t.name.toLowerCase().includes(kw));
        if (found && !ids.includes(found.id)) ids.push(found.id);
    }
    return ids;
}

function applyStatePatch(patch: Record<string, unknown>): void {
    if (patch['type'] === 'expense' || patch['type'] === 'income' || patch['type'] === 'transfer') {
        form.type = patch['type'];
    }
    if (typeof patch['amount'] === 'number' && !Number.isNaN(patch['amount'])) {
        form.amount = patch['amount'];
    }
    if (typeof patch['accountId'] === 'string' && patch['accountId']) {
        form.accountId = patch['accountId'];
    } else if (typeof patch['accountName'] === 'string' && patch['accountName']) {
        const id = findAccountIdByName(patch['accountName']);
        if (id) form.accountId = id;
    }
    if (typeof patch['destinationAccountId'] === 'string' && patch['destinationAccountId']) {
        form.destinationAccountId = patch['destinationAccountId'];
    } else if (typeof patch['destinationAccountName'] === 'string' && patch['destinationAccountName']) {
        const id = findAccountIdByName(patch['destinationAccountName']);
        if (id) form.destinationAccountId = id;
    }
    if (typeof patch['categoryId'] === 'string' && patch['categoryId']) {
        form.categoryId = patch['categoryId'];
    } else if (typeof patch['categoryName'] === 'string' && patch['categoryName']) {
        const id = findCategoryIdByName(patch['categoryName'], form.type);
        if (id) form.categoryId = id;
    }
    if (Array.isArray(patch['tagNames'])) {
        form.tagIds = findTagIdsByNames(patch['tagNames']);
    }
    if (typeof patch['comment'] === 'string') {
        form.comment = patch['comment'];
    }
    if (typeof patch['date'] === 'string' && patch['date'].trim()) {
        form.date = patch['date'].trim();
    }
}

const diffItems = computed(() => {
    if (!loadedTx.value) return [];
    const orig = loadedTx.value;
    const diffs: Array<{ label: string; before: string; after: string }> = [];

    const origAmount = Number((orig.sourceAmount / 100).toFixed(2));
    if (typeof form.amount === 'number' && Math.abs(form.amount - origAmount) > 0.001) {
        diffs.push({ label: '金额', before: `¥${origAmount.toFixed(2)}`, after: `¥${form.amount.toFixed(2)}` });
    }
    const origCat = categoriesStore.allTransactionCategoriesMap[orig.categoryId]?.name || '未分类';
    if (form.categoryId && form.categoryId !== orig.categoryId) {
        diffs.push({ label: '分类', before: origCat, after: selectedCategoryName.value || form.categoryId });
    }
    const origAcc = accountsStore.allAccountsMap[orig.sourceAccountId]?.name || '未选择';
    if (form.accountId && form.accountId !== orig.sourceAccountId) {
        diffs.push({ label: '账户', before: origAcc, after: selectedAccountName.value || form.accountId });
    }
    if (form.comment !== (orig.comment || '')) {
        diffs.push({ label: '备注', before: orig.comment || '（空）', after: form.comment || '（空）' });
    }
    const origDate = formatLocalDateTime(orig.time, orig.utcOffset);
    if (form.date && form.date !== origDate) {
        diffs.push({ label: '时间', before: origDate, after: form.date });
    }
    return diffs;
});

async function initData(): Promise<void> {
    loading.value = true;
    loadError.value = '';
    try {
        await Promise.all([
            accountsStore.loadAllAccounts({ force: false }),
            categoriesStore.loadAllCategories({ force: false }),
            tagsStore.loadAllTags({ force: false })
        ]);

        const txId = typeof props.state['transactionId'] === 'string' ? props.state['transactionId'] : '';
        if (txId) {
            const tx = await transactionsStore.getTransaction({ transactionId: txId });
            loadedTx.value = tx;
            form.type = txTypeNumberToKind(tx.type);
            form.amount = Number((tx.sourceAmount / 100).toFixed(2));
            form.accountId = tx.sourceAccountId || '';
            form.destinationAccountId = tx.destinationAccountId && tx.destinationAccountId !== '0' ? tx.destinationAccountId : '';
            form.categoryId = tx.categoryId || '';
            form.tagIds = [...(tx.tagIds || [])];
            form.comment = tx.comment || '';
            form.date = formatLocalDateTime(tx.time, tx.utcOffset);
        } else {
            loadedTx.value = null;
            if (!form.accountId && accountOptions.value.length > 0) {
                form.accountId = accountOptions.value[0]!.id;
            }
            if (!form.categoryId && categoryOptions.value.length > 0) {
                form.categoryId = categoryOptions.value[0]!.id;
            }
        }

        // Apply any AI prefilled overrides on top of loaded data
        applyStatePatch(props.state);
    } catch (err: unknown) {
        loadError.value = (err as { message?: string })?.message || '加载交易信息失败';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    initData();
});

watch(
    () => ({ ...props.state }),
    (next, prev) => {
        if (next['transactionId'] !== prev?.['transactionId']) {
            localModeOverride.value = null;
            initData();
            return;
        }
        applyStatePatch(next);
    },
    { deep: true }
);

function onTypeChange(nextType: TxKind): void {
    form.type = nextType;
    const valid = categoryOptions.value.some(c => c.id === form.categoryId);
    if (!valid) {
        form.categoryId = categoryOptions.value[0]?.id || '';
    }
}

function toggleTag(id: string): void {
    const idx = form.tagIds.indexOf(id);
    if (idx >= 0) {
        form.tagIds.splice(idx, 1);
    } else {
        form.tagIds.push(id);
    }
}

function switchToEdit(): void {
    localModeOverride.value = 'edit';
}

function switchToDelete(): void {
    const txId = loadedTx.value?.id || (typeof props.state['transactionId'] === 'string' ? props.state['transactionId'] : '');
    if (!txId) return;
    closeOverlay(props.overlayId);
    openOverlay({
        type: 'tx-delete',
        title: '确认删除交易',
        state: { transactionId: txId }
    });
}

function closeSelf(): void {
    closeOverlay(props.overlayId);
}

async function handleSubmit(): Promise<void> {
    submitError.value = '';
    if (typeof form.amount !== 'number' || Number.isNaN(form.amount) || form.amount <= 0) {
        submitError.value = '请输入大于 0 的有效金额。';
        return;
    }
    if (!form.accountId) {
        submitError.value = '请选择账户。';
        return;
    }
    if (form.type === 'transfer' && !form.destinationAccountId) {
        submitError.value = '请选择转账目标账户。';
        return;
    }
    if (!form.categoryId) {
        submitError.value = '请选择交易分类。';
        return;
    }

    submitting.value = true;
    try {
        const isEdit = activeMode.value === 'edit' && !!loadedTx.value;
        const resolvedType = kindToTxTypeNumber(form.type);
        let unixTime = loadedTx.value ? loadedTx.value.time : getCurrentUnixTime();
        if (form.date) {
            const parsedMs = Date.parse(form.date.replace(' ', 'T'));
            if (!Number.isNaN(parsedMs)) {
                unixTime = Math.floor(parsedMs / 1000);
            }
        }
        const timeZone = settingsStore.appSettings.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
        const utcOffset = getTimezoneOffsetMinutes(unixTime, timeZone);

        const tx = isEdit && loadedTx.value
            ? Transaction.of(loadedTx.value)
            : Transaction.createNewTransaction(resolvedType, unixTime, timeZone, utcOffset);

        tx.type = resolvedType;
        tx.time = unixTime;
        tx.utcOffset = utcOffset;
        tx.setCategoryId(form.categoryId);
        tx.sourceAccountId = form.accountId;
        tx.destinationAccountId = form.type === 'transfer' ? form.destinationAccountId : '0';
        const cents = Math.round(form.amount * 100);
        tx.sourceAmount = cents;
        tx.destinationAmount = form.type === 'transfer' ? cents : 0;
        tx.tagIds = [...form.tagIds];
        tx.comment = form.comment || '';

        const clientSessionId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `ov-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

        await transactionsStore.saveTransaction({
            transaction: tx,
            defaultCurrency: userStore.currentUserDefaultCurrency,
            isEdit,
            clientSessionId
        });

        desktopPageStore.addToast(isEdit ? '交易修改已保存' : '新交易已记账保存');
        closeOverlay(props.overlayId);
    } catch (err: unknown) {
        submitError.value = (err as { message?: string })?.message || '保存失败，请重试';
    } finally {
        submitting.value = false;
    }
}
</script>

<style scoped>
.tx-ov-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: var(--ov-text, #e2e8f0);
    font-size: 13px;
}

.tx-ov-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 36px 0;
    color: var(--ov-muted, #94a3b8);
}

.tx-ov-spinner {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid rgba(99, 102, 241, 0.25);
    border-top-color: #6366f1;
    animation: tx-ov-spin 0.7s linear infinite;
}

@keyframes tx-ov-spin {
    to { transform: rotate(360deg); }
}

.tx-ov-error {
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(239, 68, 68, 0.14);
    border: 1px solid rgba(239, 68, 68, 0.35);
    color: #f87171;
    font-size: 12.5px;
}

.tx-ov-hero {
    padding: 16px;
    border-radius: 14px;
    background: var(--ov-subtle-bg, rgba(255, 255, 255, 0.04));
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.2));
    text-align: center;
}

.tx-ov-type-badge {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: rgba(99, 102, 241, 0.16);
    color: #818cf8;
    margin-bottom: 6px;
}

.tx-ov-hero.type-expense .tx-ov-amount-display { color: #fb7185; }
.tx-ov-hero.type-income .tx-ov-amount-display { color: #34d399; }
.tx-ov-hero.type-transfer .tx-ov-amount-display { color: #60a5fa; }

.tx-ov-amount-display {
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.2;
}

.tx-ov-date-sub {
    margin-top: 4px;
    font-size: 12px;
    color: var(--ov-muted, #94a3b8);
}

.tx-ov-meta-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}

.tx-ov-meta-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--ov-subtle-bg, rgba(255, 255, 255, 0.03));
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.14));
}

.tx-ov-meta-item.full {
    grid-column: 1 / -1;
}

.tx-ov-meta-label {
    font-size: 11px;
    color: var(--ov-muted, #94a3b8);
}

.tx-ov-meta-value {
    font-size: 13px;
    font-weight: 500;
}

.tx-ov-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.tx-ov-tag-pill {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11.5px;
    background: rgba(99, 102, 241, 0.15);
    color: #818cf8;
}

.tx-ov-diff-banner {
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(99, 102, 241, 0.1);
    border: 1px solid rgba(99, 102, 241, 0.3);
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.tx-ov-diff-title {
    font-size: 12px;
    font-weight: 600;
    color: #818cf8;
}

.tx-ov-diff-row {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    flex-wrap: wrap;
}

.tx-ov-diff-label {
    font-weight: 600;
    min-width: 36px;
}

.tx-ov-diff-old {
    color: var(--ov-muted, #94a3b8);
    text-decoration: line-through;
}

.tx-ov-diff-arrow {
    color: #818cf8;
}

.tx-ov-diff-new {
    color: #34d399;
    font-weight: 600;
}

.tx-ov-segment {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    padding: 4px;
    border-radius: 12px;
    background: var(--ov-subtle-bg, rgba(255, 255, 255, 0.05));
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.16));
}

.tx-ov-seg-btn {
    padding: 7px 10px;
    border: none;
    border-radius: 9px;
    background: transparent;
    color: var(--ov-muted, #94a3b8);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.tx-ov-seg-btn.active.seg-expense {
    background: rgba(244, 63, 94, 0.18);
    color: #fb7185;
}

.tx-ov-seg-btn.active.seg-income {
    background: rgba(16, 185, 129, 0.18);
    color: #34d399;
}

.tx-ov-seg-btn.active.seg-transfer {
    background: rgba(59, 130, 246, 0.18);
    color: #60a5fa;
}

.tx-ov-fields {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.tx-ov-row-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}

.tx-ov-field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12px;
    color: var(--ov-muted, #94a3b8);
}

.tx-ov-input,
.tx-ov-select,
.tx-ov-textarea {
    width: 100%;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.24));
    background: var(--ov-input-bg, rgba(15, 23, 42, 0.45));
    color: var(--ov-text, #f8fafc);
    font-size: 13px;
    outline: none;
    transition: border-color 0.15s ease;
}

.tx-ov-input:focus,
.tx-ov-select:focus,
.tx-ov-textarea:focus {
    border-color: #6366f1;
}

.tx-ov-input-amount {
    font-size: 20px;
    font-weight: 700;
    padding: 10px 12px;
}

.tx-ov-tag-picker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.tx-ov-tag-chip {
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.25));
    background: transparent;
    color: var(--ov-muted, #94a3b8);
    font-size: 12px;
    cursor: pointer;
    transition: all 0.15s ease;
}

.tx-ov-tag-chip.selected {
    background: rgba(99, 102, 241, 0.2);
    border-color: rgba(99, 102, 241, 0.55);
    color: #818cf8;
}

.tx-ov-muted {
    color: var(--ov-muted, #94a3b8);
    font-size: 12px;
}

.tx-ov-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--ov-border, rgba(148, 163, 184, 0.16));
}

.tx-ov-actions-right {
    display: flex;
    align-items: center;
    gap: 8px;
}

.tx-ov-btn {
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.15s ease;
}

.tx-ov-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.tx-ov-btn.primary {
    background: linear-gradient(135deg, #6366f1, #8b5cf6);
    color: #ffffff;
}

.tx-ov-btn.primary:hover:not(:disabled) {
    filter: brightness(1.08);
}

.tx-ov-btn.ghost {
    background: transparent;
    border-color: var(--ov-border, rgba(148, 163, 184, 0.28));
    color: var(--ov-text, #e2e8f0);
}

.tx-ov-btn.danger-ghost {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.3);
    color: #f87171;
}

.tx-ov-btn.danger-ghost:hover:not(:disabled) {
    background: rgba(239, 68, 68, 0.2);
}
</style>
