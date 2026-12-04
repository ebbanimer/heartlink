import { useState } from 'react';
import { Share2, Copy, UserPlus } from 'lucide-react';
import type { Space } from './useSpace';
import { TEXT as T } from './copy';
export function InvitePartner({ space }: { space: Space }) {
  const [note, setNote] = useState('');
  const link = space.invite
    ? location.origin + location.pathname + '#join=' + space.invite
    : '';
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote(T.copied);
    } catch {
      setNote(T.copyFailed);
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: T.invitationTitle, url: link });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setNote(T.shareFailed);
    }
  }
  return (
    <section
      className="simple-card partner-invite"
      aria-labelledby="partner-invite-title"
    >
      <small>{T.signupNext}</small>
      <h2 id="partner-invite-title">
        <UserPlus size={20} /> {T.invitePartner}
      </h2>
      <p>{T.inviteHelp}</p>
      {link ? (
        <>
          <label>
            {T.partnerLink}
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
          <small>{T.inviteNote}</small>
          <button className="primary" onClick={() => void share()}>
            <Share2 size={17} />
            {T.share}
          </button>
          <button className="secondary" onClick={() => void copy()}>
            <Copy size={17} />
            {T.copyLink}
          </button>
          <button
            className="text-button"
            disabled={space.busy || !space.online}
            onClick={() => void space.act('invite')}
          >
            {T.newInvite}
          </button>
        </>
      ) : (
        <button
          className="primary"
          disabled={space.busy || !space.online}
          onClick={() => void space.act('invite')}
        >
          <UserPlus size={17} />
          {space.busy ? T.connecting : T.createInvite}
        </button>
      )}
      <p className="hint">{T.partnerPending}</p>
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
    </section>
  );
}
