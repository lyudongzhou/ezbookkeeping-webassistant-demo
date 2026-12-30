import { reactive, ref, markRaw, type Component } from 'vue';
import { apiBus } from '@webassistant/wc-runtime-core';

export type OverlayType =
    | 'tx-detail'
    | 'tx-add'
    | 'tx-edit'
    | 'tx-delete'
    | 'account-add'
    | 'account-edit'
    | 'category-add'
    | 'category-edit'
    | 'template-add'
    | 'template-edit'
    | 'schedule-add'
    | 'schedule-edit'
    | (string & {});

export interface OverlayInstance {
    id: string;
    type: OverlayType;
    title: string;
    state: Record<string, unknown>;
    minimized: boolean;
    maximized: boolean;
    zIndex: number;
    x: number;
    y: number;
    width: number;
    createdAt: number;
}

export interface OpenOverlayOptions {
    id?: string;
    type: OverlayType;
    title?: string;
    state?: Record<string, unknown>;
    width?: number;
}

const rendererRegistry = new Map<string, Component>();

export function registerOverlayRenderer(type: OverlayType, component: Component): void {
    rendererRegistry.set(type, markRaw(component));
}

export function getOverlayRenderer(type: OverlayType): Component | undefined {
    return rendererRegistry.get(type);
}

export function listRegisteredOverlayTypes(): string[] {
    return Array.from(rendererRegistry.keys());
}

const overlays = reactive<OverlayInstance[]>([]);
const focusId = ref<string | null>(null);
const assistantZIndex = ref<number>(1201);
let zCounter = 1201;
let idSeq = 1;

function nextWindowZIndex(): number {
    // Keep all windows in 1200..2200 so Vuetify menus/dialogs (2400+) and taskbar (3000) always stay above
    if (zCounter >= 2200) {
        const ordered = [...overlays].sort((a, b) => a.zIndex - b.zIndex);
        let base = 1201;
        for (const item of ordered) {
            item.zIndex = base++;
        }
        assistantZIndex.value = base++;
        zCounter = base;
    }
    return ++zCounter;
}

export function bringAssistantToFront(): void {
    assistantZIndex.value = nextWindowZIndex();
}

const DEFAULT_TITLES: Record<string, string> = {
    'tx-detail': '交易详情',
    'tx-add': '新增交易',
    'tx-edit': '编辑交易',
    'tx-delete': '确认删除交易',
    'account-add': '新增账户',
    'account-edit': '编辑账户',
    'category-add': '新增分类',
    'category-edit': '编辑分类',
    'template-add': '新增交易模板',
    'template-edit': '编辑交易模板',
    'schedule-add': '新增定期交易',
    'schedule-edit': '编辑定期交易'
};

function sanitizeStateForReport(state: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(state)) {
        if (typeof v === 'function') continue;
        out[k] = v;
    }
    return out;
}

export function getActiveMcpTreeSnapshot() {
    return {
        currentFocus: focusId.value,
        overlayCount: overlays.length,
        overlays: overlays.map(item => ({
            id: item.id,
            type: item.type,
            title: item.title,
            minimized: item.minimized,
            maximized: item.maximized,
            focused: item.id === focusId.value,
            state: sanitizeStateForReport(item.state)
        }))
    };
}

export function reportActiveMcpTree(): void {
    apiBus.report({
        source: 'active-mcp-tree',
        data: getActiveMcpTreeSnapshot()
    });
}

function computeInitialPosition(index: number, width: number): { x: number; y: number } {
    if (typeof window === 'undefined') {
        return { x: 80 + index * 28, y: 88 + index * 28 };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const offset = (index % 5) * 28;
    const x = Math.max(24, Math.min(vw - width - 24, Math.round((vw - width) / 2) + offset));
    const y = Math.max(76, Math.min(vh - 360, 96 + offset));
    return { x, y };
}

export function openOverlay(options: OpenOverlayOptions) {
    const type = options.type;
    if (!rendererRegistry.has(type)) {
        return {
            ok: false,
            error: `未注册的浮层类型「${type}」，可用类型：${listRegisteredOverlayTypes().join(', ')}`
        };
    }

    // Reuse existing overlay if same explicit id, or same type + same transactionId
    const txId = typeof options.state?.['transactionId'] === 'string' ? options.state['transactionId'] : undefined;
    const existing = overlays.find(item =>
        (options.id && item.id === options.id)
        || (txId && item.type === type && item.state['transactionId'] === txId)
    );

    if (existing) {
        if (options.title) {
            existing.title = options.title;
        }
        if (options.state) {
            Object.assign(existing.state, options.state);
        }
        existing.minimized = false;
        existing.zIndex = nextWindowZIndex();
        focusId.value = existing.id;
        reportActiveMcpTree();
        return {
            ok: true,
            reused: true,
            id: existing.id,
            type: existing.type,
            title: existing.title,
            focusId: focusId.value,
            autoSubmitted: false
        };
    }

    const width = options.width ?? (type === 'tx-delete' ? 420 : type.startsWith('category-') ? 760 : 920);
    const pos = computeInitialPosition(overlays.length, width);
    const id = options.id || `ov-${type}-${Date.now().toString(36)}-${idSeq++}`;

    const instance: OverlayInstance = {
        id,
        type,
        title: options.title || DEFAULT_TITLES[type] || type,
        state: reactive({ ...(options.state || {}) }),
        minimized: false,
        maximized: false,
        zIndex: nextWindowZIndex(),
        x: pos.x,
        y: pos.y,
        width,
        createdAt: Date.now()
    };

    overlays.push(instance);
    focusId.value = id;
    reportActiveMcpTree();

    return {
        ok: true,
        reused: false,
        id,
        type: instance.type,
        title: instance.title,
        focusId: focusId.value,
        autoSubmitted: false
    };
}

export function updateOverlay(idOrFocus: string | undefined, patch: Record<string, unknown>, title?: string) {
    const targetId = (!idOrFocus || idOrFocus === 'focus' || idOrFocus === 'current')
        ? focusId.value
        : idOrFocus;

    if (!targetId) {
        return {
            ok: false,
            error: '当前没有打开或聚焦的浮层，请先调用 openOverlay 打开浮层。'
        };
    }

    const target = overlays.find(item => item.id === targetId);
    if (!target) {
        return {
            ok: false,
            error: `未找到 ID 为「${targetId}」的浮层。`
        };
    }

    if (patch && typeof patch === 'object') {
        Object.assign(target.state, patch);
    }
    if (title) {
        target.title = title;
    }
    target.minimized = false;
    target.zIndex = nextWindowZIndex();
    focusId.value = target.id;
    reportActiveMcpTree();

    return {
        ok: true,
        id: target.id,
        type: target.type,
        title: target.title,
        state: sanitizeStateForReport(target.state),
        autoSubmitted: false
    };
}

export function closeOverlay(idOrAll?: string) {
    if (idOrAll === 'all') {
        const count = overlays.length;
        overlays.splice(0, overlays.length);
        focusId.value = null;
        reportActiveMcpTree();
        return { ok: true, closedCount: count, currentFocus: null };
    }

    const targetId = (!idOrAll || idOrAll === 'focus' || idOrAll === 'current')
        ? focusId.value
        : idOrAll;

    if (!targetId) {
        return { ok: false, error: '当前没有可关闭的浮层。' };
    }

    const idx = overlays.findIndex(item => item.id === targetId);
    if (idx === -1) {
        return { ok: false, error: `未找到 ID 为「${targetId}」的浮层。` };
    }

    overlays.splice(idx, 1);

    if (focusId.value === targetId) {
        const nextTop = [...overlays]
            .filter(item => !item.minimized)
            .sort((a, b) => b.zIndex - a.zIndex)[0]
            || overlays[overlays.length - 1]
            || null;
        focusId.value = nextTop ? nextTop.id : null;
    }

    reportActiveMcpTree();
    return {
        ok: true,
        closedId: targetId,
        currentFocus: focusId.value
    };
}

export function focusOverlay(id: string): boolean {
    const target = overlays.find(item => item.id === id);
    if (!target) {
        return false;
    }
    target.minimized = false;
    target.zIndex = nextWindowZIndex();
    focusId.value = target.id;
    reportActiveMcpTree();
    return true;
}

export function toggleMinimizeOverlay(id: string): void {
    const target = overlays.find(item => item.id === id);
    if (!target) return;
    target.minimized = !target.minimized;
    if (target.minimized && focusId.value === id) {
        const nextTop = [...overlays]
            .filter(item => !item.minimized)
            .sort((a, b) => b.zIndex - a.zIndex)[0] || null;
        focusId.value = nextTop ? nextTop.id : null;
    } else if (!target.minimized) {
        target.zIndex = nextWindowZIndex();
        focusId.value = id;
    }
    reportActiveMcpTree();
}

export function toggleMaximizeOverlay(id: string): void {
    const target = overlays.find(item => item.id === id);
    if (!target) return;
    target.maximized = !target.maximized;
    target.minimized = false;
    target.zIndex = nextWindowZIndex();
    focusId.value = id;
    reportActiveMcpTree();
}

export function moveOverlay(id: string, x: number, y: number): void {
    const target = overlays.find(item => item.id === id);
    if (!target) return;
    target.x = x;
    target.y = y;
}

export function listOverlays() {
    return getActiveMcpTreeSnapshot();
}

export function useOverlayStore() {
    return {
        overlays,
        focusId,
        assistantZIndex,
        bringAssistantToFront,
        openOverlay,
        updateOverlay,
        closeOverlay,
        focusOverlay,
        toggleMinimizeOverlay,
        toggleMaximizeOverlay,
        moveOverlay,
        listOverlays,
        reportActiveMcpTree
    };
}
