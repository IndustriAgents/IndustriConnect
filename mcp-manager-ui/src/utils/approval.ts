import { MCPTool } from '../types/mcp-types';

export interface ApprovalRequest {
    id: number;
    serverName: string;
    toolName: string;
    arguments: Record<string, unknown>;
}

/**
 * Whether the operator must approve a call before it runs.
 *
 * Only a tool its server plainly marks read-only runs unasked. destructiveHint
 * alone is not enough: servers set it to false on tools that still change
 * things, such as shelving an alarm. A tool without labels may do anything.
 */
export const needsApproval = (tool: MCPTool): boolean =>
    tool.annotations?.readOnlyHint !== true || tool.annotations.destructiveHint === true;

/** Calls waiting for the operator, one at a time and in order. */
export class ApprovalQueue {
    private waiting: Array<{ request: ApprovalRequest; settle: (approved: boolean) => void }> = [];
    private listeners = new Set<(current: ApprovalRequest | null) => void>();
    private nextId = 1;

    /** Resolves true only on an explicit yes. With nobody to ask, the answer is no. */
    ask(request: Omit<ApprovalRequest, 'id'>): Promise<boolean> {
        if (this.listeners.size === 0) return Promise.resolve(false);
        return new Promise((settle) => {
            this.waiting.push({ request: { ...request, id: this.nextId++ }, settle });
            this.notify();
        });
    }

    /** The id ties an answer to the call that was on screen, not to its successor. */
    answer(id: number, approved: boolean) {
        if (this.waiting[0]?.request.id !== id) return;
        this.waiting.shift()!.settle(approved);
        this.notify();
    }

    subscribe(listener: (current: ApprovalRequest | null) => void): () => void {
        this.listeners.add(listener);
        listener(this.current());
        return () => {
            this.listeners.delete(listener);
            if (this.listeners.size > 0) return;
            this.waiting.splice(0).forEach(({ settle }) => settle(false));
        };
    }

    private current(): ApprovalRequest | null {
        return this.waiting[0]?.request ?? null;
    }

    private notify() {
        this.listeners.forEach((listener) => listener(this.current()));
    }
}

export const approvalQueue = new ApprovalQueue();

/**
 * A value as JSON with invisible and text-reordering characters escaped, so
 * what the operator reads is what will be sent.
 */
export const visibleJSON = (value: unknown): string =>
    JSON.stringify(value, null, 2).replace(
        /[\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,
        (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
    );
