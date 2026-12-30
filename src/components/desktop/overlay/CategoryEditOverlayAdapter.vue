<template>
    <category-edit-dialog
        ref="editDialogRef"
        :embedded="true"
        @close="onDialogClose"
    />
</template>

<script setup lang="ts">
import { onMounted, watch, useTemplateRef } from 'vue';
import CategoryEditDialog from '@/views/desktop/categories/list/dialogs/EditDialog.vue';
import { CategoryType } from '@/core/category.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';
import { closeOverlay } from '@/stores/overlay.ts';

type CategoryEditDialogType = InstanceType<typeof CategoryEditDialog>;

const props = defineProps<{
    overlayId: string;
    overlayType: string;
    state: Record<string, unknown>;
}>();

const editDialogRef = useTemplateRef<CategoryEditDialogType>('editDialogRef');
const categoriesStore = useTransactionCategoriesStore();
const desktopPageStore = useDesktopPageStore();

let closedByHost = false;

function resolveCategoryType(raw: unknown): CategoryType {
    if (raw === 'income' || raw === CategoryType.Income) return CategoryType.Income;
    if (raw === 'transfer' || raw === CategoryType.Transfer) return CategoryType.Transfer;
    return CategoryType.Expense;
}

function openNativeForm(): void {
    const id = typeof props.state['categoryId'] === 'string' && props.state['categoryId']
        ? props.state['categoryId']
        : undefined;
    const currentCategory = id ? categoriesStore.allTransactionCategoriesMap[id] : undefined;

    editDialogRef.value?.open({
        id,
        currentCategory,
        type: resolveCategoryType(props.state['type']),
        parentId: typeof props.state['parentId'] === 'string' ? props.state['parentId'] : '0',
        name: typeof props.state['name'] === 'string' ? props.state['name'] : undefined,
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
