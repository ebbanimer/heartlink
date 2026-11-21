import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { TEXT as T } from './copy';
import { matches, winner } from './logic';
import type { Space } from './useSpace';
import type { Seat } from './types';
export function ClassicGames({ space }: { space: Space }) {
  const s = space.state!,
    [selected, setSelected] = useState<'ttt' | 'match' | null>('ttt'),
    game = s.game.data,
    w = winner(game.board),
    finished = w !== null || game.board.every((v) => v !== null),
    turn = game.board.filter((v) => v !== null).length % 2,
    name = (seat: Seat) =>
      s.members.find((m) => m.seat === seat)?.name ?? T.partnerAnswer,
    choice = matches[game.round % matches.length],
    both = game.choices.every((v) => v !== null);
  return (
    <>
      <h1>{T.games}</h1>
      {!selected ? (
        <>
          <p className="subtitle">{T.gameHint}</p>
          <div className="game-picker">
            <button onClick={() => setSelected('ttt')}>
              <span className="game-emoji">✕ ○</span>
              <strong>{T.ttt}</strong>
              <small>{T.tttHint}</small>
              <ChevronRight size={18} />
            </button>
            <button onClick={() => setSelected('match')}>
              <span className="game-emoji">〰</span>
              <strong>{T.match}</strong>
              <small>{T.matchHint}</small>
              <ChevronRight size={18} />
            </button>
          </div>
        </>
      ) : (
        <>
          <button className="text-button" onClick={() => setSelected(null)}>
            <ArrowLeft size={16} />
            {T.chooseGame}
          </button>
          <section className="simple-card">
            <h2>{selected === 'ttt' ? T.ttt : T.match}</h2>
            {s.members.length < 2 && <p className="hint">{T.inviteFirst}</p>}
            {selected === 'ttt' ? (
              <>
                <p className="game-status" aria-live="polite">
                  {w !== null
                    ? name(w) + ' ' + T.won
                    : finished
                      ? T.draw
                      : turn === s.self.seat
                        ? T.yourTurn
                        : T.theirTurn}
                </p>
                <div className="board" role="group" aria-label={T.ttt}>
                  {game.board.map((v, index) => (
                    <button
                      key={index}
                      aria-label={
                        'Square ' +
                        (index + 1) +
                        (v === null ? '' : ': ' + (v === 0 ? 'X' : 'O'))
                      }
                      className={v === 0 ? 'mark-x' : 'mark-o'}
                      disabled={
                        space.busy ||
                        !space.online ||
                        s.members.length < 2 ||
                        finished ||
                        turn !== s.self.seat ||
                        v !== null
                      }
                      onClick={() => {
                        void space.act('game', {
                          kind: 'move',
                          cell: index,
                          version: s.game.version,
                        });
                      }}
                    >
                      {v === null ? '' : v === 0 ? '✕' : '○'}
                    </button>
                  ))}
                </div>
                {finished && (
                  <button
                    className="primary"
                    disabled={space.busy || !space.online}
                    onClick={() => {
                      void space.act('game', {
                        kind: 'reset',
                        version: s.game.version,
                      });
                    }}
                  >
                    {T.newRound}
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="hint">{T.choose}</p>
                <h3 className="match-question">{choice.question}</h3>
                <div className="match-options">
                  {choice.options.map((option, index) => (
                    <button
                      key={option}
                      className={
                        game.choices[s.self.seat] === index ? 'selected' : ''
                      }
                      disabled={
                        space.busy ||
                        !space.online ||
                        s.members.length < 2 ||
                        game.choices[s.self.seat] !== null
                      }
                      onClick={() => {
                        void space.act('game', {
                          kind: 'choose',
                          choice: index,
                          version: s.game.version,
                        });
                      }}
                    >
                      {option}
                      {both && (
                        <small>
                          {game.choices
                            .map((v, seat) =>
                              v === index ? name(seat as Seat) : null,
                            )
                            .filter(Boolean)
                            .join(' + ')}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
                {both ? (
                  <>
                    <p className="game-status">
                      {game.choices[0] === game.choices[1]
                        ? T.matched
                        : T.different}
                    </p>
                    <button
                      className="primary"
                      disabled={space.busy || !space.online}
                      onClick={() => {
                        void space.act('game', {
                          kind: 'next',
                          version: s.game.version,
                        });
                      }}
                    >
                      {T.next}
                    </button>
                  </>
                ) : (
                  game.choices[s.self.seat] !== null && (
                    <p className="hint">{T.choiceSaved}</p>
                  )
                )}
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
