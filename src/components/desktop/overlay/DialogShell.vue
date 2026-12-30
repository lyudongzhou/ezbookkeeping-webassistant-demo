<template>
    <div v-if="embedded" class="embedded-dialog-shell">
        <slot />
    </div>
    <v-dialog v-else :width="width" :persistent="persistent" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
        <slot />
    </v-dialog>
</template>

<script setup lang="ts">
defineProps<{
    embedded?: boolean;
    width?: string | number;
    persistent?: boolean;
    modelValue?: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void;
}>();
</script>

<style scoped>
.embedded-dialog-shell {
    width: 100%;
    height: 100%;
}

.embedded-dialog-shell :deep(.v-card.dialog-layout-card) {
    box-shadow: none !important;
    border-radius: 0 !important;
    background: transparent !important;
}
</style>
