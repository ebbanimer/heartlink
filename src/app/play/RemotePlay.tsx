import { useState, useEffect, useRef } from 'react';
import type { Space } from '../useSpace';
import type { Seat } from '../types';
import type { RemoteGame } from './types';
import { PLAY as T } from './copy';
import { CATEGORIES } from './content';
import { GAME_CATALOG } from './catalog';
export function RemotePlay({
  gameId,
  space,
}: {
  gameId: RemoteGame;
  space: Space;
}) {
  const session = space.state!.playSessions?.find((s) => s.gameId === gameId),
    [note, setNote] = useState(''),
    [shown, setShown] = useState(false),
    [tick, setTick] = useState(Date.now()),
    anchor = useRef({ server: Date.now(), client: Date.now() }),
    sync = useRef('');
  useEffect(() => {
    anchor.current = {
      server: session?.serverNow ?? Date.now(),
      client: Date.now(),
    };
  }, [session?.serverNow]);
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setShown(false);
    setNote('');
  }, [session?.id, space.state!.self.seat]);
  const now = anchor.current.server + tick - anchor.current.client,
    remaining =
      session?.deadline === null || !session
        ? null
        : Math.max(0, Math.ceil((session.deadline - now) / 1000));
  useEffect(() => {
    if (
      space.demo &&
      session &&
      session.status === 'playing' &&
      remaining === 0 &&
      (gameId === 'secret-mission' || session.phase === 'answer') &&
      !space.busy
    ) {
      const key = session.id + ':' + session.round;
      if (sync.current === key) return;
      sync.current = key;
      void space
        .act('play', {
          kind: 'sync',
          sessionId: session.id,
          round: session.round,
        })
        .then((ok) => {
          if (!ok) sync.current = '';
        });
    }
  }, [remaining, session?.id, session?.phase, space.busy, tick]);
  if (!session) return <Setup gameId={gameId} space={space} />;
  const seat = space.state!.self.seat,
    name = (person: Seat) =>
      space.state!.members.find((m) => m.seat === person)?.name ?? T.unknown,
    title = GAME_CATALOG.find((g) => g.id === gameId)!.title;
  async function action(kind: string, extra: Record<string, unknown> = {}) {
    const ok = await space.act('play', {
      kind,
      sessionId: session!.id,
      round: session!.round,
      ...extra,
    });
    if (ok && kind === 'report')
      setNote(space.demo ? 'Reported in this preview only.' : T.reportDone);
    return ok;
  }
  const disabled = space.busy || !space.online;
  return (
    <section className="simple-card remote-session">
      <div className="session-heading">
        <h2>{title}</h2>
        {gameId !== 'secret-mission' && (
          <small>
            {T.round} {session.round + 1}/{session.rounds}
          </small>
        )}
      </div>
      {space.demo && (
        <div className="preview-player">
          <small>{T.previewPrivate}</small>
          <div className="segments">
            {space.state!.members.map((m) => (
              <button
                key={m.seat}
                aria-pressed={seat === m.seat}
                className={seat === m.seat ? 'selected' : ''}
                onClick={() => space.switchPreview(m.seat)}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {!space.online && <p className="hint">{T.offline}</p>}
      {session.status === 'waiting' ? (
        <>
          <p className="hint">{T.readyIntro}</p>
          <div className="ready-list">
            {([0, 1] as const).map((person) => (
              <p key={person}>
                <strong>{name(person)}</strong>
                <span>{session.ready[person] ? T.youReady : T.notReady}</span>
              </p>
            ))}
          </div>
          {!session.ready[seat] ? (
            <button
              className="primary"
              disabled={disabled}
              onClick={() => {
                void action('ready');
              }}
            >
              {T.ready}
            </button>
          ) : (
            <p className="hint">{T.waiting}</p>
          )}
          {gameId === 'same-brain' && <p className="hint">{T.timerNote}</p>}
        </>
      ) : gameId === 'secret-mission' ? (
        <>
          <div className="session-timer">
            <small>{T.timer}</small>
            <strong>{remaining === null ? '—' : formatTime(remaining)}</strong>
          </div>
          <section className="mission-card">
            <small>{T.yourMission}</small>
            {session.ownMission?.result ? (
              <>
                <p>
                  {session.ownMission.result === 'expired'
                    ? T.missionExpired
                    : session.ownMission.result === 'skipped'
                      ? T.missionSkipped
                      : session.ownMission.result === 'caught'
                        ? T.caught
                        : T.complete}
                </p>
                {['caught', 'complete'].includes(session.ownMission.result) && (
                  <h3>{session.ownMission.card.text}</h3>
                )}
                {session.ownMission.reaction && (
                  <span className="mission-reaction">
                    {session.ownMission.reaction}
                  </span>
                )}
              </>
            ) : (
              <>
                <p className="hint">{T.missionPrivate}</p>
                {shown ? (
                  <>
                    <h3>{session.ownMission?.card.text}</h3>
                    <small>{session.ownMission?.card.difficulty}</small>
                  </>
                ) : (
                  <div className="private-curtain">🤫</div>
                )}
                <button
                  className="text-button"
                  onClick={() => setShown(!shown)}
                >
                  {shown ? T.hideMission : T.showMission}
                </button>
                {!session.missionAccepted ? (
                  <button
                    className="primary"
                    disabled={disabled}
                    onClick={() => {
                      void action('accept');
                    }}
                  >
                    {T.accept}
                  </button>
                ) : (
                  <div className="mission-actions">
                    <button
                      className="primary"
                      disabled={disabled}
                      onClick={() => {
                        void action('complete');
                      }}
                    >
                      {T.complete}
                    </button>
                    <button
                      className="secondary"
                      disabled={disabled}
                      onClick={() => {
                        void action('caught');
                      }}
                    >
                      {T.caught}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          {session.partnerMission ? (
            <section className="mission-card revealed">
              <small>
                {name((1 - seat) as Seat)} · {T.missionReveal}
              </small>
              <h3>{session.partnerMission.card.text}</h3>
              <p className="hint">
                {session.partnerMission.result === 'caught'
                  ? T.caught
                  : T.complete}
              </p>
              <div className="reaction-buttons" aria-label={T.reaction}>
                {['😂', '❤️', '👏', '🙌'].map((reaction) => (
                  <button
                    key={reaction}
                    aria-label={reaction}
                    disabled={disabled}
                    onClick={() => {
                      void action('react', { reaction });
                    }}
                  >
                    {reaction}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <p className="hint">{T.missionWaiting}</p>
          )}
        </>
      ) : session.status === 'completed' ? (
        <>
          <h3>{T.summary}</h3>
          <p className="session-summary">
            <strong>
              {session.history.filter((r) => r.matched === true).length}
            </strong>{' '}
            {T.sessionOnly}
          </p>
          <p className="hint">
            {session.history.filter((r) => !r.skipped).length} {T.played}
          </p>
          <p className="hint">{T.scoreNote}</p>
        </>
      ) : (
        <>
          <div className="choice-role">
            <span>
              {gameId === 'who-knows'
                ? session.target === seat
                  ? T.own
                  : T.predict
                : 'Choose what fits you today.'}
            </span>
            {remaining !== null && (
              <strong aria-label={T.timer}>{remaining}s</strong>
            )}
          </div>
          {gameId === 'who-knows' && (
            <p className="hint">
              {T.target} {name(session.target)}
            </p>
          )}
          <h3 className="choice-question">{session.card?.question}</h3>
          {session.card?.sensitivity === 'custom' && (
            <small>Private custom question · skip any time</small>
          )}
          {session.phase === 'answer' ? (
            <>
              <div className="match-options">
                {session.card?.options.map((option, index) => (
                  <button
                    key={option}
                    aria-pressed={session.ownChoice === index}
                    className={session.ownChoice === index ? 'selected' : ''}
                    disabled={
                      disabled ||
                      session.ownChoice !== null ||
                      (remaining !== null && remaining <= 0)
                    }
                    onClick={() => {
                      void action('lock', { choice: index });
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {session.ownChoice !== null && (
                <p className="hint">
                  {T.choicesSaved} {T.waiting}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="reveal-heading">
                {session.history.at(-1)?.skipped
                  ? T.skipped
                  : session.history.at(-1)?.matched === true
                    ? gameId === 'who-knows'
                      ? 'Guessed it!'
                      : T.matched
                    : session.choices?.every((c) => c === null)
                      ? T.noPicks
                      : T.different}
              </p>
              <div className="reveal-grid">
                {([0, 1] as const).map((person) => (
                  <div key={person}>
                    <small>{name(person)}</small>
                    <strong>
                      {session.choices?.[person] === null
                        ? T.noPick
                        : session.card?.options[session.choices?.[person] ?? 0]}
                    </strong>
                  </div>
                ))}
              </div>
              {session.history.at(-1)?.matched === false && (
                <p className="hint">{T.discussion}</p>
              )}
              <button
                className="primary"
                disabled={disabled}
                onClick={() => {
                  void action('next');
                }}
              >
                {session.round === session.rounds - 1 ? T.summary : T.next}
              </button>
            </>
          )}
        </>
      )}
      {session.status === 'playing' &&
        ((gameId === 'secret-mission' && !session.ownMission?.result) ||
          (gameId !== 'secret-mission' && session.phase === 'answer')) && (
          <div className="session-actions">
            <button
              className="text-button"
              disabled={disabled}
              onClick={() => {
                void action('skip');
              }}
            >
              {T.skip}
            </button>
            <button
              className="text-button subtle"
              disabled={disabled}
              onClick={() => {
                void action('report');
              }}
            >
              {T.report}
            </button>
          </div>
        )}
      {session.status === 'completed' && (
        <button
          className="primary"
          disabled={disabled}
          onClick={() => {
            void space.act('play', {
              kind: 'start',
              gameId,
              category: session.category,
              missionHours: session.missionHours,
            });
          }}
        >
          {T.rematch}
        </button>
      )}
      <button
        className="text-button subtle"
        disabled={disabled}
        onClick={() => {
          if (window.confirm(T.endConfirm))
            void space.act('play', { kind: 'delete', sessionId: session.id });
        }}
      >
        {session.status === 'completed' ? T.delete : T.end}
      </button>
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
      <p className="hint">{T.noPressure}</p>
    </section>
  );
}
function Setup({ gameId, space }: { gameId: RemoteGame; space: Space }) {
  const categories = gameId === 'secret-mission' ? {} : CATEGORIES[gameId],
    [category, setCategory] = useState(
      Object.keys(categories)[0] ?? 'missions',
    ),
    [hours, setHours] = useState(4),
    [question, setQuestion] = useState(''),
    [options, setOptions] = useState('');
  const game = GAME_CATALOG.find((g) => g.id === gameId)!;
  return (
    <form
      className="simple-card game-setup"
      onSubmit={(e) => {
        e.preventDefault();
        void space.act('play', {
          kind: 'start',
          gameId,
          category,
          missionHours: hours,
          ...(question.trim()
            ? {
                custom: {
                  question,
                  options: options
                    .split('\n')
                    .map((v) => v.trim())
                    .filter(Boolean),
                },
              }
            : {}),
        });
      }}
    >
      <span className="game-setup-emoji">{game.emoji}</span>
      <h2>{game.title}</h2>
      <p className="hint">{game.description}</p>
      {gameId === 'secret-mission' ? (
        <label>
          {T.missionHours}
          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          >
            {[1, 4, 8].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'hour' : 'hours'}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          {T.category}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {Object.entries(categories).map(([id, label]) => (
              <option key={id} value={id}>
                {String(label)}
              </option>
            ))}
          </select>
        </label>
      )}
      {gameId === 'who-knows' && (
        <details>
          <summary>{T.custom}</summary>
          <label>
            {T.customQuestion}
            <input
              maxLength={160}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <label>
            {T.customOptions}
            <textarea
              maxLength={324}
              value={options}
              onChange={(e) => setOptions(e.target.value)}
            />
          </label>
        </details>
      )}
      {space.state!.members.length < 2 && <p className="hint">{T.connected}</p>}
      <button
        className="primary"
        disabled={
          space.busy || !space.online || space.state!.members.length < 2
        }
      >
        {T.start}
      </button>
      <p className="hint">{T.noPressure}</p>
    </form>
  );
}
function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600),
    m = Math.floor((seconds % 3600) / 60),
    s = seconds % 60;
  return h ? h + 'h ' + m + 'm' : m + ':' + String(s).padStart(2, '0');
}
