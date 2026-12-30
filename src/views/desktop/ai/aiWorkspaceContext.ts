import type { InjectionKey, Ref, ComputedRef } from 'vue';
import type { LocalMcpState, RuntimeRoute } from '@webassistant/chat-client';
import type { AgentSocketState } from '@webassistant/chat-client';

export type SpotlightTab = 'chat' | 'local' | 'rules';

export interface AIWorkspaceController {
    runPrompt: (text: string) => void;
    openOverlay: (tab?: SpotlightTab) => void;
    closeOverlay: () => void;
    returnToCommandHub: () => void;
    wsStatus: Ref<AgentSocketState>;
    localMcpState: Ref<LocalMcpState>;
    routes: Ref<readonly RuntimeRoute[]>;
    totalToolCount: ComputedRef<number>;
    isDarkTheme: ComputedRef<boolean>;
    toggleTheme: () => void;
}

export const AI_WORKSPACE_KEY: InjectionKey<AIWorkspaceController> = Symbol('ezbookkeeping-ai-workspace');
