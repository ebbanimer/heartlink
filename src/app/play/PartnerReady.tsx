import { useState } from 'react';
import type { Space } from '../useSpace';
import { PLAY as T } from './copy';
export function PartnerReady({
  space,
  open,
}: {
  space: Space;
  open: () => void;
}) {
  const [dismissed, setDismissed] = useState('');
  const state = space.state;
  const session = state?.playSessions?.find((s) => s.gameId === 'who-knows');
  if (!state || !session || session.status === 'completed') return null;
  const partner = state.self.seat === 0 ? 1 : 0;
  const answered = session.locked[partner] && !session.locked[state.self.seat];
  const ready =
    session.ready[partner] &&
    (session.status === 'waiting' ||
      (session.round === 0 && session.phase === 'answer'));
  const key =
    session.id + ':' + session.round + ':' + (answered ? 'answer' : 'ready');
  if ((!answered && !ready) || dismissed === key) return null;
  const name = state.members.find((m) => m.seat === partner)?.name ?? T.unknown;
  return (
    <aside className="notice" role="status" aria-live="polite">
      <span>
        {name} {answered ? T.partnerAnsweredNotice : T.partnerReadyNotice}
      </span>
      <button className="text-button" onClick={open}>
        {T.openGame}
      </button>
      <button
        className="text-button"
        aria-label={T.dismissNotice}
        onClick={() => setDismissed(key)}
      >
        ×
      </button>
    </aside>
  );
}
