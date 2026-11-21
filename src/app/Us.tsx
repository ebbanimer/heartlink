import { useState, type FormEvent } from 'react';
import { Share2, Bell, Download, Check } from 'lucide-react';
import { TEXT as T } from './copy';
import type { Space } from './useSpace';
import { notificationSupport, subscribe, unsubscribe } from './push';
export function Us({ space }: { space: Space }) {
  const s = space.state!,
    [note, setNote] = useState(''),
    [deleting, setDeleting] = useState(false),
    [confirm, setConfirm] = useState(''),
    [showKey, setShowKey] = useState(false);
  const link = space.invite
    ? location.origin + location.pathname + '#join=' + space.invite
    : '';
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join me on Heartlink', url: link });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setNote(T.shareFailed);
      }
    } else {
      try {
        await navigator.clipboard.writeText(link);
        setNote(T.copied);
      } catch {
        setNote(T.copyFailed);
      }
    }
  }
  function backup() {
    const blob = new Blob(
        [
          'Heartlink private connection key\n\n' +
            space.token +
            '\n\nKeep this private. Open Heartlink and choose Reconnect with a key.\n',
        ],
        { type: 'text/plain' },
      ),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'hartlink-connection-key.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <h1>{T.us}</h1>
      <section className="couple-card">
        <div className="couple-avatars">
          {s.members.map((m) => (
            <span key={m.seat}>{m.name.charAt(0).toUpperCase()}</span>
          ))}
          {s.members.length < 2 && <span>?</span>}
        </div>
        <h2>{s.members.map((m) => m.name).join(' & ')}</h2>
        {s.members.length < 2 && (
          <>
            <p className="hint">{T.partnerPending}</p>
            {space.invite ? (
              <>
                <label>
                  {T.invite}
                  <textarea
                    readOnly
                    rows={3}
                    value={link}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
                <small>{T.inviteNote}</small>
                <button
                  className="primary"
                  onClick={() => {
                    void share();
                  }}
                >
                  <Share2 size={17} />
                  {T.share}
                </button>
                <button
                  className="text-button subtle"
                  disabled={space.busy || !space.online}
                  onClick={() => {
                    void space.act('invite');
                  }}
                >
                  {T.invitePartner}
                </button>
              </>
            ) : (
              <button
                className="primary"
                disabled={space.busy || !space.online}
                onClick={() => {
                  void space.act('invite');
                }}
              >
                {T.invitePartner}
              </button>
            )}
          </>
        )}
      </section>
      {space.demo ? (
        <section className="simple-card">
          <p className="hint">{T.noSync}</p>
          <span>{T.previewSwitch}</span>
          <div className="segments">
            {s.members.map((m) => (
              <button
                key={m.seat}
                className={s.self.seat === m.seat ? 'selected' : ''}
                onClick={() => space.switchPreview(m.seat)}
              >
                {m.name}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <Reminder space={space} />
      )}
      {note && (
        <p role="status" className="hint">
          {note}
        </p>
      )}
      {!space.demo && (
        <details className="account-details">
          <summary>{T.account}</summary>
          <p className="hint">{T.backupHint}</p>
          <button
            className="secondary"
            onClick={() => {
              backup();
              setShowKey(true);
            }}
          >
            <Download size={17} />
            {T.backup}
          </button>
          {showKey && (
            <label>
              {T.access}
              <input
                type="password"
                readOnly
                value={space.token}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}
          <button
            className="text-button"
            onClick={() => {
              if (!space.busy && window.confirm(T.disconnectWarning))
                space.disconnect();
            }}
          >
            {T.disconnect}
          </button>
          <button
            className="text-button danger"
            onClick={() => setDeleting(!deleting)}
          >
            {T.delete}
          </button>
          {deleting && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await space.act('space', { confirm }, 'DELETE'))
                  space.disconnect();
              }}
            >
              <p className="hint">{T.deleteWarning}</p>
              <input
                aria-label="Type DELETE to confirm"
                autoComplete="off"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <button
                className="danger-button"
                disabled={confirm !== 'DELETE' || space.busy || !space.online}
              >
                {T.deleteConfirm}
              </button>
            </form>
          )}
        </details>
      )}
      {space.demo && (
        <button className="text-button" onClick={space.disconnect}>
          {T.leavePreview}
        </button>
      )}
    </>
  );
}
function Reminder({ space }: { space: Space }) {
  const s = space.state!,
    [weekday, setWeekday] = useState(s.reminder.weekday),
    [time, setTime] = useState(s.reminder.time),
    [zone, setZone] = useState(
      s.reminder.enabled
        ? s.reminder.timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
    [note, setNote] = useState(''),
    [enabling, setEnabling] = useState(false);
  async function enable(e: FormEvent) {
    e.preventDefault();
    setNote('');
    const supported = notificationSupport();
    if (supported !== 'supported') {
      setNote(supported === 'install' ? T.installForPush : T.pushUnsupported);
      return;
    }
    if (!s.pushPublicKey) {
      setNote(T.notificationsSetup);
      return;
    }
    setEnabling(true);
    try {
      const sub = await subscribe(s.pushPublicKey);
      if (
        await space.act(
          'reminder',
          { weekday, time, timezone: zone, subscription: sub.toJSON() },
          'PUT',
        )
      )
        setNote(T.enabled);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setEnabling(false);
    }
  }
  return (
    <section className="simple-card">
      <div className="section-icon">
        <Bell size={22} />
      </div>
      <h2>{T.weekly}</h2>
      <p className="hint">{T.weeklyHint}</p>
      {s.reminder.enabled && (
        <p className="success">
          <Check size={15} />
          {T.enabled}
        </p>
      )}
      <form
        onSubmit={(e) => {
          void enable(e);
        }}
        className="settings-form"
      >
        <div className="form-row">
          <label>
            {T.day}
            <select
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
            >
              {T.dayNames.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </label>
          <label>
            {T.time}
            <input
              type="time"
              required
              step={900}
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        <label>
          {T.timezone}
          <input
            required
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={space.busy || !space.online || enabling || !s.pushPublicKey}
        >
          {enabling
            ? T.enabling
            : s.reminder.enabled
              ? T.updateReminder
              : T.enable}
        </button>
        {!s.pushPublicKey && <p className="hint">{T.notificationsSetup}</p>}
      </form>
      {s.reminder.enabled && (
        <>
          <button
            className="text-button"
            disabled={space.busy || !space.online}
            onClick={async () => {
              if (await space.act('push-test')) setNote(T.sent);
            }}
          >
            {T.test}
          </button>
          <button
            className="text-button subtle"
            disabled={space.busy || !space.online}
            onClick={async () => {
              if (await space.act('reminder', {}, 'DELETE')) {
                try {
                  await unsubscribe();
                } catch {}
                setNote(T.reminderOff);
              }
            }}
          >
            {T.disable}
          </button>
        </>
      )}
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
    </section>
  );
}
