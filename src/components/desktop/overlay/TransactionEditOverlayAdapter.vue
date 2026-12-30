<template>
    <edit-dialog
        ref="editDialogRef"
        :type="dialogPageType"
        :embedded="true"
        @close="onDialogClose"
    />
</template>

<script setup lang="ts">
import { computed, onMounted, watch, useTemplateRef } from 'vue';
import EditDialog, { type TransactionEditOptions, type TransactionEditPatch } from '@/views/desktop/transactions/list/dialogs/EditDialog.vue';
import { TransactionEditPageType } from '@/views/base/transactions/TransactionEditPageBase.ts';
import { TransactionType } from '@/core/transaction.ts';
import { TemplateType } from '@/core/template.ts';
import { transactionTypeToCategoryType } from '@/lib/category.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionTagsStore } from '@/stores/transactionTag.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import { closeOverlay } from '@/stores/overlay.ts';

type EditDialogType = InstanceType<typeof EditDialog>;

const props = defineProps<{
    overlayId: string;
    overlayType: string;
    state: Record<string, unknown>;
}>();

const isTemplateMode = computed<boolean>(() =>
    props.overlayType === 'template-add'
    || props.overlayType === 'template-edit'
    || props.overlayType === 'schedule-add'
    || props.overlayType === 'schedule-edit'
);

const dialogPageType = computed<TransactionEditPageType>(() =>
    isTemplateMode.value ? TransactionEditPageType.Template : TransactionEditPageType.Transaction
);

const editDialogRef = useTemplateRef<EditDialogType>('editDialogRef');
const accountsStore = useAccountsStore();
const categoriesStore = useTransactionCategoriesStore();
const tagsStore = useTransactionTagsStore();
const desktopPageStore = useDesktopPageStore();

let closedByHost = false;

function resolveTxType(raw: unknown): number | undefined {
    if (raw === 'income' || raw === 2) return TransactionType.Income;
    if (raw === 'expense' || raw === 3) return TransactionType.Expense;
    if (raw === 'transfer' || raw === 4) return TransactionType.Transfer;
    return undefined;
}

function findAccountIdByName(name: unknown): string | undefined {
    if (typeof name !== 'string' || !name.trim()) return undefined;
    const kw = name.trim().toLowerCase();
    const candidates: Array<{ id: string; name: string }> = [];
    for (const acc of accountsStore.allAccounts) {
        if (acc.hidden) continue;
        if (acc.subAccounts && acc.subAccounts.length > 0) {
            for (const sub of acc.subAccounts) {
                if (!sub.hidden) candidates.push({ id: sub.id, name: `${acc.name} / ${sub.name}` });
            }
        } else {
            candidates.push({ id: acc.id, name: acc.name });
        }
    }
    return candidates.find(a => a.name.toLowerCase() === kw)?.id
        || candidates.find(a => a.name.toLowerCase().includes(kw))?.id;
}

function findCategoryIdByName(name: unknown, txType?: number): string | undefined {
    if (typeof name !== 'string' || !name.trim()) return undefined;
    const kw = name.trim().toLowerCase();
    const resolvedType = txType ?? TransactionType.Expense;
    const catType = transactionTypeToCategoryType(resolvedType);
    if (!catType) return undefined;
    const primaries = categoriesStore.allTransactionCategories[catType] || [];
    const subs: Array<{ id: string; name: string; parent: string }> = [];
    for (const p of primaries) {
        if (p.hidden) continue;
        for (const s of (p.subCategories || [])) {
            if (!s.hidden) subs.push({ id: s.id, name: s.name, parent: p.name });
        }
    }
    return subs.find(s => s.name.toLowerCase() === kw)?.id
        || subs.find(s => s.name.toLowerCase().includes(kw) || s.parent.toLowerCase().includes(kw))?.id;
}

function findTagIdsByNames(names: unknown): string[] | undefined {
    if (!Array.isArray(names)) return undefined;
    const allTags = Object.values(tagsStore.allTransactionTagsMap).filter(t => !t.hidden);
    const ids: string[] = [];
    for (const raw of names) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const kw = raw.trim().toLowerCase();
        const found = allTags.find(t => t.name.toLowerCase() === kw)
            || allTags.find(t => t.name.toLowerCase().includes(kw));
        if (found && !ids.includes(found.id)) ids.push(found.id);
    }
    return ids;
}

function parseDateToUnix(raw: unknown): number | undefined {
    if (typeof raw !== 'string' || !raw.trim()) return undefined;
    const ms = Date.parse(raw.trim().replace(' ', 'T'));
    return Number.isNaN(ms) ? undefined : Math.floor(ms / 1000);
}

function buildPatchFromState(state: Record<string, unknown>): TransactionEditPatch {
    const type = resolveTxType(state['type']);
    const amountCents = typeof state['amount'] === 'number' && !Number.isNaN(state['amount'])
        ? Math.round(state['amount'] * 100)
        : undefined;
    const accountId = typeof state['accountId'] === 'string' && state['accountId']
        ? state['accountId']
        : findAccountIdByName(state['accountName']);
    const destinationAccountId = typeof state['destinationAccountId'] === 'string' && state['destinationAccountId']
        ? state['destinationAccountId']
        : findAccountIdByName(state['destinationAccountName']);
    const categoryId = typeof state['categoryId'] === 'string' && state['categoryId']
        ? state['categoryId']
        : findCategoryIdByName(state['categoryName'], type);
    const tagIds = findTagIdsByNames(state['tagNames']);
    const comment = typeof state['comment'] === 'string' ? state['comment'] : undefined;
    const time = parseDateToUnix(state['date']);

    return {
        type,
        time,
        amount: amountCents,
        categoryId,
        accountId,
        destinationAccountId,
        tagIds,
        comment
    };
}

async function openNativeForm(): Promise<void> {
    await Promise.all([
        accountsStore.loadAllAccounts({ force: false }),
        categoriesStore.loadAllCategories({ force: false }),
        tagsStore.loadAllTags({ force: false })
    ]);

    const txId = typeof props.state['transactionId'] === 'string' && props.state['transactionId']
        ? props.state['transactionId']
        : (typeof props.state['templateId'] === 'string' && props.state['templateId'] ? props.state['templateId'] : undefined);
    const patch = buildPatchFromState(props.state);
    const hasPatchFields = Object.values(patch).some(v => v !== undefined);

    const templateType = props.overlayType === 'schedule-add' || props.overlayType === 'schedule-edit'
        ? TemplateType.Schedule.type
        : (props.overlayType === 'template-add' || props.overlayType === 'template-edit' ? TemplateType.Normal.type : undefined);

    const options: TransactionEditOptions = {
        id: txId,
        templateType,
        initialMode: props.overlayType === 'tx-detail' ? 'view' : 'edit',
        type: patch.type,
        time: patch.time,
        amount: patch.amount,
        categoryId: patch.categoryId,
        accountId: patch.accountId,
        destinationAccountId: patch.destinationAccountId,
        tagIds: patch.tagIds ? patch.tagIds.join(',') : undefined,
        comment: patch.comment,
        noTransactionDraft: true,
        patch: txId && hasPatchFields ? patch : undefined
    };

    editDialogRef.value?.open(options).then(result => {
        if (result && result.message) {
            desktopPageStore.addToast(result.message);
        }
    }).catch(error => {
        if (error && !error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function onDialogClose(): void {
    if (!closedByHost) {
        closedByHost = true;
        closeOverlay(props.overlayId);
    }
}

onMounted(() => {
    openNativeForm();
});

watch(
    () => ({ ...props.state }),
    (next, prev) => {
        if (next['transactionId'] !== prev?.['transactionId']) {
            openNativeForm();
            return;
        }
        const patch = buildPatchFromState(next);
        editDialogRef.value?.applyPatch(patch);
    },
    { deep: true }
);
</script>
