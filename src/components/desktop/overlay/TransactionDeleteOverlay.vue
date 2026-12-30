<template>
    <div class="tx-del-card">
        <div v-if="loading" class="tx-del-loading">正在读取待删除交易信息…</div>

        <div v-else-if="loadError" class="tx-del-error">{{ loadError }}</div>

        <template v-else-if="loadedTx">
            <div class="tx-del-alert">
                <strong>即将永久删除以下交易记录</strong>
                <span>删除后账户余额将自动回算，此操作不可撤销，请核对后点击确认。</span>
            </div>

            <div class="tx-del-summary">
                <div class="tx-del-row">
                    <span>金额</span>
                    <strong class="tx-del-amt">¥{{ (loadedTx.sourceAmount / 100).toFixed(2) }}</strong>
                </div>
                <div class="tx-del-row">
                    <span>类型</span>
                    <span>{{ typeText }}</span>
                </div>
                <div class="tx-del-row">
                    <span>时间</span>
                    <span>{{ formattedDate }}</span>
                </div>
                <div class="tx-del-row">
                    <span>账户</span>
                    <span>{{ accountName || '—' }}</span>
                </div>
                <div class="tx-del-row">
                    <span>分类</span>
                    <span>{{ categoryName || '—' }}</span>
                </div>
                <div class="tx-del-row">
                    <span>备注</span>
                    <span>{{ loadedTx.comment || '无备注' }}</span>
                </div>
            </div>

            <div v-if="deleteError" class="tx-del-error">{{ deleteError }}</div>

            <div class="tx-del-actions">
                <button type="button" class="tx-del-btn ghost" :disabled="deleting" @click="closeSelf">
                    取消
                </button>
                <button type="button" class="tx-del-btn danger" :disabled="deleting" @click="confirmDelete">
                    {{ deleting ? '删除中…' : '确认永久删除' }}
                </button>
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { TransactionType } from '@/core/transaction.ts';
import type { Transaction } from '@/models/transaction.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionsStore } from '@/stores/transaction.ts';
import { useUserStore } from '@/stores/user.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import { closeOverlay } from '@/stores/overlay.ts';

const props = defineProps<{
    overlayId: string;
    overlayType: string;
    state: Record<string, unknown>;
}>();

const accountsStore = useAccountsStore();
const categoriesStore = useTransactionCategoriesStore();
const transactionsStore = useTransactionsStore();
const userStore = useUserStore();
const desktopPageStore = useDesktopPageStore();

const loading = ref<boolean>(false);
const deleting = ref<boolean>(false);
const loadError = ref<string>('');
const deleteError = ref<string>('');
const loadedTx = ref<Transaction | null>(null);

const typeText = computed(() => {
    if (!loadedTx.value) return '';
    if (loadedTx.value.type === TransactionType.Income) return '收入';
    if (loadedTx.value.type === TransactionType.Expense) return '支出';
    if (loadedTx.value.type === TransactionType.Transfer) return '转账';
    return '余额调整';
});

const formattedDate = computed(() => {
    if (!loadedTx.value?.time) return '';
    return new Date((loadedTx.value.time + loadedTx.value.utcOffset * 60) * 1000)
        .toISOString()
        .slice(0, 16)
        .replace('T', ' ');
});

const accountName = computed(() =>
    loadedTx.value ? (accountsStore.allAccountsMap[loadedTx.value.sourceAccountId]?.name || '') : ''
);

const categoryName = computed(() =>
    loadedTx.value ? (categoriesStore.allTransactionCategoriesMap[loadedTx.value.categoryId]?.name || '') : ''
);

async function loadTarget(): Promise<void> {
    const txId = typeof props.state['transactionId'] === 'string' ? props.state['transactionId'] : '';
    if (!txId) {
        loadError.value = '缺少交易 ID（transactionId）';
        return;
    }

    loading.value = true;
    loadError.value = '';
    try {
        await Promise.all([
            accountsStore.loadAllAccounts({ force: false }),
            categoriesStore.loadAllCategories({ force: false })
        ]);
        loadedTx.value = await transactionsStore.getTransaction({ transactionId: txId });
    } catch (err: unknown) {
        loadError.value = (err as { message?: string })?.message || '读取交易信息失败';
    } finally {
        loading.value = false;
    }
}

onMounted(() => {
    loadTarget();
});

watch(
    () => props.state['transactionId'],
    () => {
        loadTarget();
    }
);

function closeSelf(): void {
    closeOverlay(props.overlayId);
}

async function confirmDelete(): Promise<void> {
    if (!loadedTx.value) return;
    deleting.value = true;
    deleteError.value = '';
    try {
        await transactionsStore.deleteTransaction({
            transaction: loadedTx.value,
            defaultCurrency: userStore.currentUserDefaultCurrency
        });
        desktopPageStore.addToast('交易已删除');
        closeOverlay(props.overlayId);
    } catch (err: unknown) {
        deleteError.value = (err as { message?: string })?.message || '删除失败，请重试';
    } finally {
        deleting.value = false;
    }
}
</script>

<style scoped>
.tx-del-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: var(--ov-text, #e2e8f0);
    font-size: 13px;
}

.tx-del-loading {
    text-align: center;
    padding: 28px 0;
    color: var(--ov-muted, #94a3b8);
}

.tx-del-alert {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 14px;
    border-radius: 12px;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.35);
    color: #fca5a5;
}

.tx-del-alert strong {
    color: #f87171;
    font-size: 13.5px;
}

.tx-del-alert span {
    font-size: 12px;
    opacity: 0.9;
}

.tx-del-summary {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--ov-subtle-bg, rgba(255, 255, 255, 0.04));
    border: 1px solid var(--ov-border, rgba(148, 163, 184, 0.18));
}

.tx-del-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.tx-del-row > span:first-child {
    color: var(--ov-muted, #94a3b8);
    font-size: 12px;
}

.tx-del-amt {
    font-size: 16px;
    color: #fb7185;
}

.tx-del-error {
    padding: 9px 12px;
    border-radius: 10px;
    background: rgba(239, 68, 68, 0.15);
    color: #f87171;
    font-size: 12.5px;
}

.tx-del-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--ov-border, rgba(148, 163, 184, 0.16));
}

.tx-del-btn {
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
}

.tx-del-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.tx-del-btn.ghost {
    background: transparent;
    border-color: var(--ov-border, rgba(148, 163, 184, 0.28));
    color: var(--ov-text, #e2e8f0);
}

.tx-del-btn.danger {
    background: linear-gradient(135deg, #ef4444, #dc2626);
    color: #ffffff;
}
</style>
