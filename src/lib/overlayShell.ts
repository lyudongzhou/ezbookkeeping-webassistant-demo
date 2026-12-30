import TransactionEditOverlayAdapter from '@/components/desktop/overlay/TransactionEditOverlayAdapter.vue';
import TransactionDeleteOverlay from '@/components/desktop/overlay/TransactionDeleteOverlay.vue';
import AccountEditOverlayAdapter from '@/components/desktop/overlay/AccountEditOverlayAdapter.vue';
import CategoryEditOverlayAdapter from '@/components/desktop/overlay/CategoryEditOverlayAdapter.vue';
import {
    registerOverlayRenderer,
    openOverlay as storeOpenOverlay,
    updateOverlay as storeUpdateOverlay,
    closeOverlay as storeCloseOverlay,
    listOverlays as storeListOverlays,
    type OverlayType
} from '@/stores/overlay.ts';

let registered = false;

export function ensureDefaultOverlayRenderers(): void {
    if (registered) return;
    registered = true;
    registerOverlayRenderer('tx-detail', TransactionEditOverlayAdapter);
    registerOverlayRenderer('tx-add', TransactionEditOverlayAdapter);
    registerOverlayRenderer('tx-edit', TransactionEditOverlayAdapter);
    registerOverlayRenderer('tx-delete', TransactionDeleteOverlay);
    registerOverlayRenderer('account-add', AccountEditOverlayAdapter);
    registerOverlayRenderer('account-edit', AccountEditOverlayAdapter);
    registerOverlayRenderer('category-add', CategoryEditOverlayAdapter);
    registerOverlayRenderer('category-edit', CategoryEditOverlayAdapter);
    registerOverlayRenderer('template-add', TransactionEditOverlayAdapter);
    registerOverlayRenderer('template-edit', TransactionEditOverlayAdapter);
    registerOverlayRenderer('schedule-add', TransactionEditOverlayAdapter);
    registerOverlayRenderer('schedule-edit', TransactionEditOverlayAdapter);
}

export interface OpenOverlayParams {
    /** 浮层类型：tx-detail 交易详情 / tx-add 新增交易 / tx-edit 编辑交易 / tx-delete 删除交易确认 */
    type: OverlayType;
    /** 浮层标题（可选，缺省按类型自动命名） */
    title?: string;
    /** 传递给浮层纯表单组件的业务 state（如 transactionId、type、amount、categoryName、accountName、destinationAccountName、tagNames、comment、date） */
    state?: Record<string, unknown>;
    /** 可选显式浮层 ID */
    id?: string;
}

export interface UpdateOverlayParams {
    /** 目标浮层 ID（缺省或传 focus/current 时更新当前焦点浮层） */
    id?: string;
    /** 要合并更新的表单字段补丁（如 { amount: 38, comment: '和同事拼单' }） */
    patch: Record<string, unknown>;
    /** 可选的新标题 */
    title?: string;
}

export function createOverlayShellMethods() {
    ensureDefaultOverlayRenderers();

    return {
        openOverlay(params: OpenOverlayParams) {
            return storeOpenOverlay({
                id: params.id,
                type: params.type,
                title: params.title,
                state: params.state
            });
        },
        updateOverlay(params: UpdateOverlayParams) {
            return storeUpdateOverlay(params.id, params.patch, params.title);
        },
        closeOverlay(idOrAll?: string) {
            return storeCloseOverlay(idOrAll);
        },
        listOverlays() {
            return storeListOverlays();
        }
    };
}
