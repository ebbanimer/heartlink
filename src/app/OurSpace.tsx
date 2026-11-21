import { ThemeSettings } from './ThemeControls';
import { useState } from 'react';
import { CalendarDays, Camera, Plus } from 'lucide-react';
import type { Space } from './useSpace';
import type { SharedEvent } from './types';
import { upcomingEvents, AFFECTION_STYLES } from './calendar';
import { OUR as T } from './ourCopy';
import { Us } from './Us';
import { SharedAlbum } from './SharedAlbum';
export function OurSpace({ space }: { space: Space }) {
  const s = space.state!,
    [tab, setTab] = useState<'dates' | 'album'>('dates'),
    [editing, setEditing] = useState<SharedEvent | null | undefined>(undefined);
  const events = upcomingEvents(s.events ?? [], s.day);
  return (
    <>
      <h1>{T.title}</h1>
      <div className="segments">
        <button
          className={tab === 'dates' ? 'selected' : ''}
          onClick={() => setTab('dates')}
        >
          <CalendarDays size={15} />
          {T.dates}
        </button>
        <button
          className={tab === 'album' ? 'selected' : ''}
          onClick={() => setTab('album')}
        >
          <Camera size={15} />
          {T.album}
        </button>
      </div>
      {tab === 'dates' ? (
        <>
          <button
            className="text-button"
            disabled={!space.online}
            onClick={() => setEditing(null)}
          >
            <Plus size={16} />
            {T.addEvent}
          </button>
          {editing !== undefined && (
            <EventForm
              key={editing?.id ?? 'new'}
              space={space}
              event={editing}
              close={() => setEditing(undefined)}
            />
          )}
          <p className="hint">{T.reminderNote}</p>
          {!events.length && <p className="hint">{T.emptyEvents}</p>}
          {events.map((event) => (
            <article
              key={event.id}
              className={
                'simple-card shared-event ' + (event.due ? 'reminder-due' : '')
              }
            >
              <small>
                {T.kinds[event.kind]}
                {event.due ? ' · Reminder' : ''}
              </small>
              <h2>{event.title}</h2>
              <p>
                {new Date(event.next + 'T12:00:00').toLocaleDateString(
                  undefined,
                  { year: 'numeric', month: 'short', day: 'numeric' },
                )}
                {event.annual ? ' · Every year' : ''}
              </p>
              <div className="event-actions">
                <button
                  className="text-button"
                  disabled={space.busy || !space.online}
                  onClick={() => setEditing(event)}
                >
                  {T.edit}
                </button>
                <button
                  className="text-button subtle"
                  disabled={space.busy || !space.online}
                  onClick={() => {
                    if (window.confirm(T.removeEvent))
                      void space.act('event-delete', { id: event.id });
                  }}
                >
                  {T.remove}
                </button>
              </div>
            </article>
          ))}
        </>
      ) : (
        <SharedAlbum space={space} />
      )}
      <section className="simple-card">
        <h2>{T.appreciation}</h2>
        <p className="hint">{T.appreciationHint}</p>
        <label>
          <span className="sr-only">{T.appreciation}</span>
          <select
            value={s.appreciationStyle ?? 'words'}
            disabled={space.busy || !space.online}
            onChange={(e) => {
              void space.act('appreciation', { style: e.target.value });
            }}
          >
            {Object.entries(AFFECTION_STYLES).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </section>
      <ThemeSettings />
      <details className="our-settings">
        <summary>{T.settings}</summary>
        <Us space={space} />
      </details>
    </>
  );
}
function EventForm({
  space,
  event,
  close,
}: {
  space: Space;
  event: SharedEvent | null;
  close: () => void;
}) {
  const [form, setForm] = useState({
    id: event?.id,
    title: event?.title ?? '',
    kind: event?.kind ?? 'anniversary',
    date: event?.date ?? space.state!.day,
    annual: event?.annual ?? true,
    reminderDays: event ? event.reminderDays : (1 as number | null),
  });
  return (
    <form
      className="simple-card settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await space.act('events', form)) close();
      }}
    >
      <label>
        {T.eventTitle}
        <input
          required
          maxLength={100}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </label>
      <label>
        {T.kind}
        <select
          value={form.kind}
          onChange={(e) => {
            const kind = e.target.value as SharedEvent['kind'];
            setForm({
              ...form,
              kind,
              annual: kind === 'anniversary' || kind === 'birthday',
            });
          }}
        >
          {Object.entries(T.kinds).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        {T.date}
        <input
          type="date"
          required
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
        />
      </label>
      <label className="toggle-label">
        <input
          type="checkbox"
          checked={form.annual}
          onChange={(e) => setForm({ ...form, annual: e.target.checked })}
        />
        {T.annual}
      </label>
      <label>
        {T.reminder}
        <select
          value={String(form.reminderDays)}
          onChange={(e) =>
            setForm({
              ...form,
              reminderDays:
                e.target.value === 'null' ? null : Number(e.target.value),
            })
          }
        >
          <option value="null">{T.none}</option>
          <option value="0">{T.today}</option>
          <option value="1">{T.tomorrow}</option>
          <option value="7">{T.week}</option>
        </select>
      </label>
      <button className="primary" disabled={space.busy || !space.online}>
        {T.save}
      </button>
      <button type="button" className="text-button" onClick={close}>
        {T.cancel}
      </button>
    </form>
  );
}
