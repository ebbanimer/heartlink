import { Appreciation } from './Appreciation';
import { upcomingEvents } from './calendar';
import { useState } from 'react';
import {
  MessageCircle,
  Gamepad2,
  MapPin,
  ChevronRight,
  ArrowLeft,
  Check,
  Bell,
} from 'lucide-react';
import { TEXT as T } from './copy';
import type { Space } from './useSpace';
export function Today({
  space,
  play,
  dates,
  conversation,
}: {
  space: Space;
  play: () => void;
  dates: () => void;
  conversation: () => void;
}) {
  const s = space.state!,
    [mode, setMode] = useState<'talk' | 'answer'>('talk');
  return (
    <>
      <div className="eyebrow">
        {s.self.name}
        {s.members.length === 2
          ? ' & ' + s.members.find((m) => m.seat !== s.self.seat)!.name
          : ''}
      </div>
      <h1>{T.today}</h1>
      <section className="daily-card">
        <div className="card-label">
          <MessageCircle size={16} />
          {T.daily}
          <span>
            {new Date(s.day + 'T12:00:00').toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
        <h2>{s.question}</h2>
        <div className="segments" aria-label={T.answerModeLabel}>
          <button
            className={mode === 'talk' ? 'selected' : ''}
            onClick={() => setMode('talk')}
          >
            {T.talk}
          </button>
          <button
            className={mode === 'answer' ? 'selected' : ''}
            onClick={() => setMode('answer')}
          >
            {T.answer}
          </button>
        </div>
        {mode === 'talk' ? (
          <>
            <p className="hint">{T.talkHint}</p>
            <button
              className={s.discussed ? 'secondary' : 'primary'}
              disabled={space.busy || !space.online || s.discussed}
              onClick={() => {
                void space.act('discussed', { day: s.day, done: true });
              }}
            >
              <Check size={17} />
              {T.discussed}
            </button>
            {s.discussed && (
              <button
                className="text-button subtle"
                disabled={space.busy || !space.online}
                onClick={() => {
                  void space.act('discussed', { day: s.day, done: false });
                }}
              >
                {T.undo}
              </button>
            )}
          </>
        ) : (
          <Answer key={s.day + '-' + s.self.seat} space={space} />
        )}
      </section>
      <Appreciation space={space} />
      {upcomingEvents(s.events ?? [], s.day)
        .filter((event) => event.days >= 0)
        .slice(0, 1)
        .map((event) => (
          <section className="next-moment" key={event.id}>
            <small>{event.due ? 'Reminder' : 'Coming up'}</small>
            <strong>{event.title}</strong>
            <span>
              {event.next} · {event.days === 0 ? 'Today' : event.days + ' days'}
            </span>
          </section>
        ))}
      <div className="quick-grid">
        <button onClick={play}>
          <Gamepad2 size={25} />
          <strong>{T.play}</strong>
          <span>{T.playHint}</span>
          <ChevronRight size={16} />
        </button>
        <button onClick={dates}>
          <MapPin size={25} />
          <strong>{T.findDate}</strong>
          <span>{T.findDateHint}</span>
          <ChevronRight size={16} />
        </button>
      </div>
      <button className="conversation-link" onClick={conversation}>
        <Bell size={19} />
        <span>
          <strong>{T.weekly}</strong>
          <small>{T.conversationHint}</small>
        </span>
        <ChevronRight size={18} />
      </button>
    </>
  );
}
function Answer({ space }: { space: Space }) {
  const s = space.state!,
    [text, setText] = useState(s.answer),
    [editing, setEditing] = useState(!s.answer);
  return (
    <div className="answer-area">
      {editing ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await space.act('answer', { day: s.day, text }))
              setEditing(false);
          }}
        >
          <label className="sr-only" htmlFor="daily-answer">
            {T.placeholder}
          </label>
          <textarea
            id="daily-answer"
            required
            maxLength={1200}
            placeholder={T.placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            className="primary"
            disabled={space.busy || !space.online || !text.trim()}
          >
            {T.saveAnswer}
          </button>
        </form>
      ) : (
        <div className="answer-saved">
          <small>{T.saved}</small>
          <p>{s.answer}</p>
          <button
            className="text-button"
            onClick={() => {
              setText(s.answer);
              setEditing(true);
            }}
          >
            {T.editAnswer}
          </button>
        </div>
      )}
      <div className="partner-answer">
        <small>
          {s.members.find((m) => m.seat !== s.self.seat)?.name ??
            T.partnerAnswer}
        </small>
        <p>{s.partnerAnswer ?? (s.partnerAnswered ? T.reveal : T.waiting)}</p>
      </div>
    </div>
  );
}
export function Conversation({ close }: { close: () => void }) {
  return (
    <>
      <button className="text-button" onClick={close}>
        <ArrowLeft size={16} />
        {T.conversationReturn}
      </button>
      <h1>{T.weeklyTitle}</h1>
      {T.weeklyQuestions.map((question, index) => (
        <section className="simple-card" key={question}>
          <span className="number">0{index + 1}</span>
          <h2>{question}</h2>
        </section>
      ))}
    </>
  );
}
