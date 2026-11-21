import { useState, useEffect, useRef } from 'react';
import type { Space } from '../useSpace';
import type { Seat } from '../types';
import { PLAY as T } from './copy';
import { judgeTaps, targetSlots, matchWinner, type Tap } from './localRules';
type Phase =
  'setup' | 'countdown' | 'wait' | 'go' | 'result' | 'finished' | 'paused';
export function TapBattle({
  space,
  close,
}: {
  space: Space;
  close: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('setup'),
    [best, setBest] = useState<5 | 7>(5),
    [accessible, setAccessible] = useState(
      () =>
        typeof matchMedia === 'function' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches,
    ),
    [scores, setScores] = useState<[number, number]>([0, 0]),
    [slots, setSlots] = useState<[number, number]>([0, 0]),
    [count, setCount] = useState(3),
    [message, setMessage] = useState('');
  const live = useRef(phase),
    pending = useRef<Tap[]>([]),
    resolver = useRef<ReturnType<typeof setTimeout> | null>(null);
  live.current = phase;
  const name = (seat: Seat) =>
    space.state!.members.find((m) => m.seat === seat)?.name ?? T.unknown;
  function pause() {
    if (['go', 'wait', 'countdown'].includes(live.current)) {
      live.current = 'paused';
      pending.current = [];
      if (resolver.current) clearTimeout(resolver.current);
      setPhase('paused');
    }
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      if (resolver.current) clearTimeout(resolver.current);
    };
  }, []);
  function finish(taps: Tap[]) {
    if (!['go', 'wait', 'countdown'].includes(live.current)) return;
    const result = judgeTaps(taps);
    live.current = 'result';
    const next: [number, number] = [...scores];
    if (result.winner !== null) next[result.winner]++;
    setScores(next);
    setMessage(
      result.reason === 'tie'
        ? T.tie
        : result.reason === 'early'
          ? T.falseStart
          : result.reason === 'decoy'
            ? T.decoy
            : name(result.winner!) + ' ' + T.roundWon,
    );
    setPhase(matchWinner(next, best) !== null ? 'finished' : 'result');
    if (typeof navigator.vibrate === 'function') navigator.vibrate(35);
  }
  function tap(seat: Seat, cell: number | null, at: number) {
    if (
      !['go', 'wait', 'countdown'].includes(live.current) ||
      pending.current.some((t) => t.seat === seat)
    )
      return;
    const kind =
      live.current !== 'go'
        ? 'early'
        : cell === slots[seat]
          ? 'correct'
          : 'decoy';
    pending.current.push({ seat, kind, at });
    if (!resolver.current)
      resolver.current = setTimeout(() => {
        resolver.current = null;
        finish(pending.current);
      }, 40);
  }
  function begin() {
    if (resolver.current) clearTimeout(resolver.current);
    resolver.current = null;
    pending.current = [];
    setCount(3);
    setMessage('');
    setPhase('countdown');
  }
  useEffect(() => {
    if (phase !== 'countdown') return;
    const started = Date.now();
    const timer = setInterval(() => {
      const left = 3 - Math.floor((Date.now() - started) / 1000);
      setCount(Math.max(1, left));
      if (left <= 0) {
        clearInterval(timer);
        setPhase('wait');
      }
    }, 80);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'wait') return;
    const timer = setTimeout(
      () => {
        setSlots(targetSlots());
        setPhase('go');
      },
      700 + Math.random() * 1000,
    );
    return () => clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'go') return;
    const timer = setTimeout(
      () => finish([]),
      accessible ? 6000 : Math.max(1800, 4000 - (scores[0] + scores[1]) * 250),
    );
    return () => clearTimeout(timer);
  }, [phase, accessible]);
  if (phase === 'setup')
    return (
      <section className="simple-card game-setup">
        <h2>Tap Battle</h2>
        <p className="hint">{T.tapInstruction}</p>
        <label>
          {T.best}
          <select
            value={best}
            onChange={(e) => setBest(Number(e.target.value) as 5 | 7)}
          >
            <option value={5}>5</option>
            <option value={7}>7</option>
          </select>
        </label>
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={accessible}
            onChange={(e) => setAccessible(e.target.checked)}
          />
          {T.easy}
        </label>
        <p className="hint">{T.easyHint}</p>
        <p className="hint">{T.localReady}</p>
        <button className="primary" onClick={begin}>
          {T.start}
        </button>
        <p className="hint">{T.local}</p>
      </section>
    );
  const winner = matchWinner(scores, best);
  return (
    <div
      className="tap-arena"
      role="dialog"
      aria-modal="true"
      aria-label="Tap Battle"
    >
      <div className="tap-toolbar">
        <button
          onClick={() => {
            pause();
            close();
          }}
        >
          {T.back}
        </button>
        <span>
          Tap Battle · {scores[0]} : {scores[1]}
        </span>
        <button onClick={pause}>{T.pause}</button>
      </div>
      {([1, 0] as const).map((seat) => (
        <section
          key={seat}
          className={'tap-zone player-' + seat}
          onPointerCancel={pause}
          onPointerDown={(e) => {
            e.preventDefault();
            tap(seat, null, e.timeStamp);
          }}
        >
          <strong>
            {name(seat)} · {seat === 0 ? T.tapCircle : T.tapDiamond}
          </strong>
          <div className="tap-targets">
            {Array.from({ length: 6 }, (_, cell) => (
              <button
                key={cell}
                aria-label={
                  phase === 'go'
                    ? cell === slots[seat]
                      ? T.tapShape[seat]
                      : cell % 2 === 0
                        ? T.tapShape[1 - seat]
                        : 'Triangle'
                    : 'Waiting for target'
                }
                aria-disabled={phase !== 'go'}
                className={
                  'target-cell ' +
                  (phase === 'go'
                    ? cell === slots[seat]
                      ? 'shape-' + seat
                      : 'shape-' + (cell % 2 === 0 ? 1 - seat : 2)
                    : 'hidden-target')
                }
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  tap(seat, cell, e.timeStamp);
                }}
                onKeyDown={(e) => {
                  if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    tap(seat, cell, performance.now());
                  }
                }}
              >
                <span />
                {accessible && phase === 'go' && (
                  <small>
                    {cell === slots[seat]
                      ? T.tapShape[seat]
                      : cell % 2 === 0
                        ? T.tapShape[1 - seat]
                        : 'Triangle'}
                  </small>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
      <div className="tap-center" aria-live="polite">
        {phase === 'countdown'
          ? count
          : phase === 'wait'
            ? T.wait
            : phase === 'go'
              ? T.go
              : null}
      </div>
      {['result', 'finished', 'paused'].includes(phase) && (
        <div className="tap-result">
          <section className="simple-card">
            <h2>
              {phase === 'paused'
                ? T.paused
                : winner !== null
                  ? name(winner) + ' ' + T.winner
                  : message}
            </h2>
            {winner !== null && <p className="hint">{T.reward}</p>}
            <button
              className="primary"
              onClick={() => {
                if (winner !== null) setScores([0, 0]);
                begin();
              }}
            >
              {phase === 'paused'
                ? T.resume
                : winner !== null
                  ? T.rematch
                  : T.next}
            </button>
            <button className="text-button" onClick={close}>
              {T.back}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
