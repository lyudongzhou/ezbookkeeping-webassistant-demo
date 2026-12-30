<template>
    <div class="ov-host-root" :class="dark ? 'ov-theme-dark' : 'ov-theme-light'">
        <!-- Active Floating Windows -->
        <div
            v-for="ov in visibleOverlays"
            :key="ov.id"
            class="ov-window"
            :class="{
                'is-focused': ov.id === focusId,
                'is-maximized': ov.maximized
            }"
            :style="windowStyle(ov)"
            @pointerdown="onWindowPointerDown(ov.id)"
        >
            <header class="ov-header" @pointerdown="startDrag($event, ov)">
                <div class="ov-header-left">
                    <span class="ov-focus-dot" :class="{ active: ov.id === focusId }"></span>
                    <span class="ov-title">{{ ov.title }}</span>
                    <span v-if="ov.id === focusId" class="ov-focus-badge">AI 焦点</span>
                </div>
                <div class="ov-header-actions" @pointerdown.stop>
                    <button
                        type="button"
                        class="ov-ctrl-btn"
                        title="最小化"
                        @click="toggleMinimizeOverlay(ov.id)"
                    >
                        —
                    </button>
                    <button
                        type="button"
                        class="ov-ctrl-btn"
                        :title="ov.maximized ? '还原' : '最大化'"
                        @click="toggleMaximizeOverlay(ov.id)"
                    >
                        {{ ov.maximized ? '❐' : '□' }}
                    </button>
                    <button
                        type="button"
                        class="ov-ctrl-btn close"
                        title="关闭"
                        @click="closeOverlay(ov.id)"
                    >
                        ✕
                    </button>
                </div>
            </header>

            <div class="ov-body" :class="{ 'no-pad': ov.type !== 'tx-delete' }">
                <component
                    :is="getOverlayRenderer(ov.type)"
                    v-if="getOverlayRenderer(ov.type)"
                    :overlay-id="ov.id"
                    :overlay-type="ov.type"
                    :state="ov.state"
                />
                <div v-else class="ov-missing">
                    未找到类型「{{ ov.type }}」对应的渲染组件
                </div>
            </div>
        </div>

        <!-- Minimized Overlays Dock Pill Bar (bottom-left so it never collides with bottom-right Dock or bottom-center Island) -->
        <div v-if="minimizedOverlays.length" class="ov-minimized-tray">
            <button
                v-for="ov in minimizedOverlays"
                :key="ov.id"
                type="button"
                class="ov-min-pill"
                @click="focusOverlay(ov.id)"
            >
                <span class="ov-min-dot"></span>
                <span class="ov-min-title">{{ ov.title }}</span>
                <span class="ov-min-close" @click.stop="closeOverlay(ov.id)">✕</span>
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import {
    useOverlayStore,
    getOverlayRenderer,
    type OverlayInstance
} from '@/stores/overlay.ts';

defineProps<{
    dark?: boolean;
}>();

const {
    overlays,
    focusId,
    focusOverlay,
    closeOverlay,
    toggleMinimizeOverlay,
    toggleMaximizeOverlay,
    moveOverlay
} = useOverlayStore();

const visibleOverlays = computed(() => overlays.filter(item => !item.minimized));
const minimizedOverlays = computed(() => overlays.filter(item => item.minimized));

function windowStyle(ov: OverlayInstance): Record<string, string | number> {
    if (ov.maximized) {
        return {
            zIndex: ov.zIndex
        };
    }
    return {
        zIndex: ov.zIndex,
        left: `${ov.x}px`,
        top: `${ov.y}px`,
        width: `${ov.width}px`
    };
}

function onWindowPointerDown(id: string): void {
    if (focusId.value !== id) {
        focusOverlay(id);
    }
}

let draggingId: string | null = null;
let dragOffsetX = 0;
let dragOffsetY = 0;

function onPointerMove(e: PointerEvent): void {
    if (!draggingId) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const nextX = Math.max(8, Math.min(vw - 140, e.clientX - dragOffsetX));
    const nextY = Math.max(56, Math.min(vh - 64, e.clientY - dragOffsetY));
    moveOverlay(draggingId, nextX, nextY);
}

function onPointerUp(): void {
    draggingId = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
}

function startDrag(e: PointerEvent, ov: OverlayInstance): void {
    if (ov.maximized || e.button !== 0) return;
    focusOverlay(ov.id);
    draggingId = ov.id;
    dragOffsetX = e.clientX - ov.x;
    dragOffsetY = e.clientY - ov.y;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
}

onBeforeUnmount(() => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
});
</script>

<style scoped>
.ov-host-root {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 2350;
}

.ov-theme-dark {
    --ov-bg: rgba(15, 23, 42, 0.88);
    --ov-header-bg: rgba(30, 41, 59, 0.72);
    --ov-text: #f1f5f9;
    --ov-muted: #94a3b8;
    --ov-border: rgba(148, 163, 184, 0.22);
    --ov-subtle-bg: rgba(255, 255, 255, 0.04);
    --ov-input-bg: rgba(15, 23, 42, 0.6);
    --ov-shadow: 0 24px 64px rgba(2, 6, 23, 0.62);
}

.ov-theme-light {
    --ov-bg: rgba(255, 255, 255, 0.94);
    --ov-header-bg: rgba(248, 250, 252, 0.9);
    --ov-text: #0f172a;
    --ov-muted: #64748b;
    --ov-border: rgba(15, 23, 42, 0.14);
    --ov-subtle-bg: rgba(15, 23, 42, 0.035);
    --ov-input-bg: #ffffff;
    --ov-shadow: 0 20px 56px rgba(15, 23, 42, 0.16);
}

.ov-window {
    position: fixed;
    pointer-events: auto;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 96px);
    display: flex;
    flex-direction: column;
    border-radius: 18px;
    background: var(--ov-bg);
    color: var(--ov-text);
    border: 1px solid var(--ov-border);
    box-shadow: var(--ov-shadow);
    backdrop-filter: blur(22px) saturate(150%);
    -webkit-backdrop-filter: blur(22px) saturate(150%);
    overflow: hidden;
    transition: box-shadow 0.18s ease, border-color 0.18s ease;
}

.ov-window.is-focused {
    border-color: rgba(99, 102, 241, 0.62);
    box-shadow: var(--ov-shadow), 0 0 0 1px rgba(99, 102, 241, 0.35), 0 0 28px rgba(99, 102, 241, 0.18);
}

.ov-window.is-maximized {
    inset: 68px 24px 86px 24px !important;
    width: auto !important;
    max-width: none;
    max-height: none;
}

.ov-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 14px;
    background: var(--ov-header-bg);
    border-bottom: 1px solid var(--ov-border);
    cursor: grab;
    user-select: none;
}

.ov-header:active {
    cursor: grabbing;
}

.ov-header-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.ov-focus-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ov-muted);
    opacity: 0.45;
    flex-shrink: 0;
}

.ov-focus-dot.active {
    background: #6366f1;
    opacity: 1;
    box-shadow: 0 0 8px rgba(99, 102, 241, 0.8);
}

.ov-title {
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ov-focus-badge {
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    background: rgba(99, 102, 241, 0.18);
    color: #818cf8;
    flex-shrink: 0;
}

.ov-header-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
}

.ov-ctrl-btn {
    width: 26px;
    height: 26px;
    border-radius: 8px;
    border: none;
    background: transparent;
    color: var(--ov-muted);
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.14s ease;
}

.ov-ctrl-btn:hover {
    background: var(--ov-subtle-bg);
    color: var(--ov-text);
}

.ov-ctrl-btn.close:hover {
    background: rgba(239, 68, 68, 0.18);
    color: #f87171;
}

.ov-body {
    padding: 16px;
    overflow-y: auto;
    flex: 1;
}

.ov-body.no-pad {
    padding: 0;
}

.ov-missing {
    padding: 20px;
    text-align: center;
    color: var(--ov-muted);
    font-size: 13px;
}

.ov-minimized-tray {
    position: fixed;
    left: 18px;
    bottom: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    pointer-events: auto;
    z-index: 2390;
}

.ov-min-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border-radius: 999px;
    border: 1px solid var(--ov-border);
    background: var(--ov-bg);
    color: var(--ov-text);
    box-shadow: var(--ov-shadow);
    backdrop-filter: blur(16px);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
}

.ov-min-pill:hover {
    border-color: rgba(99, 102, 241, 0.55);
}

.ov-min-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #6366f1;
}

.ov-min-close {
    font-size: 11px;
    opacity: 0.65;
    padding: 0 2px;
}

.ov-min-close:hover {
    opacity: 1;
    color: #f87171;
}
</style>
