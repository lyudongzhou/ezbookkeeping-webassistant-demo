<template>
    <account-edit-dialog
        ref="editDialogRef"
        :embedded="true"
        @close="onDialogClose"
    />
</template>

<script setup lang="ts">
import { onMounted, watch, useTemplateRef } from 'vue';
import AccountEditDialog from '@/views/desktop/accounts/list/dialogs/EditDialog.vue';
import { AccountCategory } from '@/core/account.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import { closeOverlay } from '@/stores/overlay.ts';

type AccountEditDialogType = InstanceType<typeof AccountEditDialog>;

const props = defineProps<{
    overlayId: string;
    overlayType: string;
    state: Record<string, unknown>;
}>();

const editDialogRef = useTemplateRef<AccountEditDialogType>('editDialogRef');
const accountsStore = useAccountsStore();
const desktopPageStore = useDesktopPageStore();

let closedByHost = false;

function resolveAccountCategory(raw: unknown): number | undefined {
    if (typeof raw === 'number') return raw;
    if (typeof raw !== 'string') return undefined;
    const map: Record<string, number> = {
        cash: AccountCategory.Cash.type,
        checking: AccountCategory.CheckingAccount.type,
        savings: AccountCategory.SavingsAccount.type,
        credit_card: AccountCategory.CreditCard.type,
        virtual: AccountCategory.VirtualAccount.type,
        debt: AccountCategory.DebtAccount.type,
        receivables: AccountCategory.Receivables.type,
        deposit: AccountCategory.CertificateOfDeposit.type,
        investment: AccountCategory.InvestmentAccount.type
    };
    return map[raw.trim().toLowerCase()];
}

function openNativeForm(): void {
    const id = typeof props.state['accountId'] === 'string' && props.state['accountId']
        ? props.state['accountId']
        : undefined;
    const currentAccount = id ? accountsStore.allAccountsMap[id] : undefined;
    const balanceVal = props.state['balance'];
    const balanceCents = typeof balanceVal === 'number' && !Number.isNaN(balanceVal)
        ? String(Math.round(balanceVal * 100))
        : (typeof balanceVal === 'string' ? balanceVal : undefined);

    editDialogRef.value?.open({
        id,
        currentAccount,
        category: resolveAccountCategory(props.state['category']),
        name: typeof props.state['name'] === 'string' ? props.state['name'] : undefined,
        balance: balanceCents,
        comment: typeof props.state['comment'] === 'string' ? props.state['comment'] : undefined
    }).then(result => {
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
    () => {
        openNativeForm();
    },
    { deep: true }
);
</script>
