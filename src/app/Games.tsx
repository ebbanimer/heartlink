import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Space } from './useSpace';
import { GAME_CATALOG } from './play/catalog';
import { PLAY as T } from './play/copy';
import { TapBattle } from './play/TapBattle';
import { DontLaugh } from './play/DontLaugh';
import { RemotePlay } from './play/RemotePlay';
import { ClassicGames } from './ClassicGames';
import type { GameId, RemoteGame } from './play/types';
export function Games({ space }: { space: Space }) {
  const [selected, setSelected] = useState<GameId | 'classic' | null>(null),
    [filter, setFilter] = useState<'all' | 'local' | 'remote'>('all');
  return (
    <>
      {!selected ? (
        <>
          <h1>Play a little.</h1>
          <p className="subtitle">{T.intro}</p>
          <div className="interest-chips game-filters">
            {(['all', 'local', 'remote'] as const).map((value) => (
              <button
                key={value}
                aria-pressed={filter === value}
                className={filter === value ? 'selected' : ''}
                onClick={() => setFilter(value)}
              >
                {value === 'all'
                  ? 'All games'
                  : value === 'local'
                    ? T.onePhone
                    : T.twoPhones}
              </button>
            ))}
          </div>
          <div className="play-catalog">
            {GAME_CATALOG.filter(
              (game) =>
                game.status === 'playable' &&
                (filter === 'all' ||
                  game.mode ===
                    (filter === 'local' ? T.onePhone : T.twoPhones)),
            ).map((game) => {
              const session = space.state!.playSessions?.find(
                (s) => s.gameId === game.id,
              );
              return (
                <button
                  className={'catalog-game catalog-' + game.id}
                  key={game.id}
                  onClick={() => setSelected(game.id as GameId)}
                >
                  <span className="catalog-emoji">{game.emoji}</span>
                  <span className="catalog-info">
                    <small>
                      {game.mode} · {game.duration}
                    </small>
                    <strong>{game.title}</strong>
                    <span>{game.description}</span>
                    {session?.status !== 'completed' && session && (
                      <em>{T.continue}</em>
                    )}
                  </span>
                  <ChevronRight size={19} />
                </button>
              );
            })}
          </div>
          <button
            className="text-button"
            onClick={() => setSelected('classic')}
          >
            {T.classic} · Quick classic
          </button>
          <details className="planned-games">
            <summary>{T.planned}</summary>
            <p className="hint">{T.plannedHint}</p>
            {GAME_CATALOG.filter((game) => game.status === 'planned').map(
              (game) => (
                <div key={game.id}>
                  <span>{game.emoji}</span>
                  <strong>{game.title}</strong>
                  <small>Planned</small>
                </div>
              ),
            )}
          </details>
        </>
      ) : (
        <>
          <button className="text-button" onClick={() => setSelected(null)}>
            <ArrowLeft size={16} />
            {T.back}
          </button>
          {selected === 'tap-battle' ? (
            <TapBattle space={space} close={() => setSelected(null)} />
          ) : selected === 'dont-laugh' ? (
            <DontLaugh space={space} />
          ) : selected === 'classic' ? (
            <ClassicGames space={space} />
          ) : (
            <RemotePlay
              key={selected}
              gameId={selected as RemoteGame}
              space={space}
            />
          )}
        </>
      )}
    </>
  );
}
