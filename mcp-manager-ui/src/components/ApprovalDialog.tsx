import { useEffect, useRef, useState } from 'react';
import { ApprovalRequest, approvalQueue, visibleJSON } from '../utils/approval';

/** Long enough that a double click on one call cannot also approve the next. */
const ARM_DELAY_MS = 600;

export default function ApprovalDialog() {
  const [request, setRequest] = useState<ApprovalRequest | null>(null);
  useEffect(() => approvalQueue.subscribe(setRequest), []);
  return request && <ApprovalPrompt key={request.id} request={request} />;
}

function ApprovalPrompt({ request }: { request: ApprovalRequest }) {
  const [armed, setArmed] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const denyRef = useRef<HTMLButtonElement>(null);
  const { id, serverName, toolName } = request;

  useEffect(() => {
    // The safe answer has focus, so a stray Enter never starts anything.
    denyRef.current?.focus();
    const timer = setTimeout(() => setArmed(true), ARM_DELAY_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') approvalQueue.answer(id, false);
      if (e.key !== 'Tab') return;
      // Keep focus inside: the composer behind must not be reachable.
      const buttons = panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), pre');
      if (!buttons?.length) return;
      const last = buttons[buttons.length - 1];
      const edge = e.shiftKey ? buttons[0] : last;
      if (document.activeElement === edge || !panelRef.current?.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : buttons[0]).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [id]);

  const entries = Object.entries(request.arguments);

  return (
    <div className="modal-scrim">
      <div
        className="modal is-narrow"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="approval-title"
        aria-describedby="approval-reason"
        ref={panelRef}
      >
        <div className="modal-head">
          <h2 id="approval-title">Run this tool?</h2>
        </div>
        <div className="modal-body">
          <p id="approval-reason" className="approval-reason">
            The model wants to run a tool that is not marked read-only. It may change equipment.
          </p>
          <dl className="approval-call">
            <dt>Server</dt>
            <dd>{serverName}</dd>
            <dt>Tool</dt>
            <dd>{toolName}</dd>
            {entries.map(([name, value]) => (
              <div key={name} className="approval-arg">
                <dt>{visibleJSON(name).slice(1, -1)}</dt>
                <dd>
                  <pre tabIndex={0}>{visibleJSON(value)}</pre>
                </dd>
              </div>
            ))}
          </dl>
          {entries.length === 0 && <p className="approval-reason">It has no arguments.</p>}
        </div>
        <div className="modal-foot">
          <button
            type="button"
            className="btn"
            ref={denyRef}
            onClick={() => approvalQueue.answer(id, false)}
          >
            Don’t run
          </button>
          <button
            type="button"
            className="btn is-primary"
            disabled={!armed}
            onClick={() => approvalQueue.answer(id, true)}
          >
            Run once
          </button>
        </div>
      </div>
    </div>
  );
}
