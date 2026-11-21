import { useState, useEffect, useRef } from 'react';
import type { Space } from '../useSpace';
import type { Seat } from '../types';
import { PLAY as T } from './copy';
import { performances, shuffled } from './content';
export function DontLaugh({ space }: { space: Space }) {
  const [phase, setPhase] = useState<
      | 'setup'
      | 'handoff'
      | 'ready'
      | 'running'
      | 'paused'
      | 'result'
      | 'finished'
    >('setup'),
    [length, setLength] = useState(45),
    [quiet, setQuiet] = useState(false),
    [deck, setDeck] = useState(performances),
    [index, setIndex] = useState(0),
    [turn, setTurn] = useState(0),
    [scores, setScores] = useState<[number, number]>([0, 0]),
    [remaining, setRemaining] = useState(45000),
    [shown, setShown] = useState(false),
    [note, setNote] = useState('');
  const end = useRef(0),
    phaseRef = useRef(phase),
    remainingRef = useRef(remaining);
  phaseRef.current = phase;
  remainingRef.current = remaining;
  const actor = (turn % 2) as Seat,
    listener = (1 - actor) as Seat,
    name = (seat: Seat) =>
      space.state!.members.find((m) => m.seat === seat)?.name ?? T.unknown,
    card = deck[index % deck.length],
    winner = scores[0] >= 2 ? 0 : scores[1] >= 2 ? 1 : null;
  function settle(laughed: boolean) {
    if (phaseRef.current !== 'running') return;
    phaseRef.current = 'result';
    setShown(false);
    const next: [number, number] = [...scores];
    next[laughed ? actor : listener]++;
    setScores(next);
    setNote(laughed ? name(listener) + ' laughed!' : T.held);
    setPhase(next.some((v) => v >= 2) ? 'finished' : 'result');
    if (typeof navigator.vibrate === 'function') navigator.vibrate(35);
  }
  function pause() {
    if (phaseRef.current === 'running') {
      remainingRef.current = Math.max(0, end.current - Date.now());
      setRemaining(remainingRef.current);
      phaseRef.current = 'paused';
      setPhase('paused');
      setShown(false);
    }
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, []);
  useEffect(() => {
    if (phase !== 'running') return;
    end.current = Date.now() + remaining;
    const interval = setInterval(() => {
      const left = Math.max(0, end.current - Date.now());
      setRemaining(left);
      if (left === 0) settle(false);
    }, 100);
    return () => clearInterval(interval);
  }, [phase]);
  function next() {
    phaseRef.current = 'handoff';
    setTurn(turn + 1);
    setIndex(index + 1);
    setRemaining(length * 1000);
    setShown(false);
    setNote('');
    setPhase('handoff');
  }
  async function report() {
    pause();
    if (
      await space.act('play-report', {
        promptId: card.id,
        version: card.version,
      })
    ) {
      next();
      setNote(space.demo ? 'Reported in this preview only.' : T.reportDone);
    }
  }
  if (phase === 'setup')
    return (
      <section className="simple-card game-setup">
        <h2>Don’t Laugh</h2>
        <p className="hint">{T.laughInstruction}</p>
        <label>
          {T.roundLength}
          <select
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          >
            {[30, 45, 60].map((n) => (
              <option key={n} value={n}>
                {n} {T.seconds}
              </option>
            ))}
          </select>
        </label>
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={quiet}
            onChange={(e) => setQuiet(e.target.checked)}
          />
          {T.quiet}
        </label>
        <p className="hint">{T.quietHint}</p>
        <button
          className="primary"
          onClick={() => {
            setDeck(shuffled(performances.filter((v) => !quiet || v.quiet)));
            setScores([0, 0]);
            setTurn(0);
            setIndex(0);
            setRemaining(length * 1000);
            setPhase('handoff');
          }}
        >
          {T.start}
        </button>
        <p className="hint">{T.local}</p>
      </section>
    );
  return (
    <section className="simple-card laugh-game">
      <div className="session-heading">
        <h2>Don’t Laugh</h2>
        <span>
          {scores[0]} : {scores[1]}
        </span>
      </div>
      <p className="hint">
        {T.performer}: {name(actor)} · {T.listener}: {name(listener)}
      </p>
      {phase === 'handoff' ? (
        <>
          <div className="private-curtain">
            <span>🤫</span>
            <h3>
              {T.handoff} {name(actor)}
            </h3>
            <button
              className="primary"
              onClick={() => {
                setShown(true);
                setPhase('ready');
              }}
            >
              {T.show}
            </button>
          </div>
        </>
      ) : phase === 'ready' ? (
        <>
          <div className="performance-card">
            <small>Read privately, then hide the card.</small>
            <h3>{card.text}</h3>
          </div>
          <button
            className="primary"
            onClick={() => {
              setShown(false);
              setPhase('running');
            }}
          >
            {T.startTimer}
          </button>
        </>
      ) : phase === 'running' ? (
        <>
          <div className="big-timer" aria-label={T.timer}>
            {Math.ceil(remaining / 1000)}
          </div>
          {shown ? (
            <div className="performance-card">
              <h3>{card.text}</h3>
              <button className="text-button" onClick={() => setShown(false)}>
                {T.hide}
              </button>
            </div>
          ) : (
            <p className="hint">{T.listen}</p>
          )}
          <button className="primary laugh-button" onClick={() => settle(true)}>
            {T.laughed}
          </button>
          <button className="text-button" onClick={pause}>
            {T.pause}
          </button>
          <button
            className="text-button subtle"
            onClick={() => setShown(!shown)}
          >
            {shown ? T.hide : T.show}
          </button>
        </>
      ) : phase === 'paused' ? (
        <>
          <h3>{T.paused}</h3>
          <button className="primary" onClick={() => setPhase('running')}>
            {T.resume}
          </button>
        </>
      ) : (
        <>
          <h3 className="game-status">
            {winner !== null ? name(winner as Seat) + ' ' + T.winner : note}
          </h3>
          <button
            className="primary"
            onClick={() => {
              if (winner !== null) {
                setPhase('setup');
                setNote('');
              } else next();
            }}
          >
            {winner !== null ? T.rematch : T.next}
          </button>
        </>
      )}
      {!['result', 'finished'].includes(phase) && (
        <div className="session-actions">
          <button className="text-button" onClick={next}>
            {T.skip}
          </button>
          <button
            className="text-button subtle"
            disabled={space.busy || !space.online}
            onClick={() => {
              void report();
            }}
          >
            {T.report}
          </button>
        </div>
      )}
      {note && ['handoff', 'ready'].includes(phase) && (
        <p role="status" className="hint">
          {note}
        </p>
      )}
      <p className="hint">{T.noPressure}</p>
    </section>
  );
}
