import { Heart, Check } from 'lucide-react';
import type { Space } from './useSpace';
import { affectionAction } from './calendar';
export function Appreciation({ space }: { space: Space }) {
  const s = space.state!;
  return (
    <section className="appreciation-card">
      <div className="card-label">
        <Heart size={16} />A little appreciation
      </div>
      <p>
        {affectionAction(
          s.partnerAppreciationStyle,
          s.day,
          s.preferences.distance,
        )}
      </p>
      <button
        className="text-button"
        disabled={space.busy || !space.online}
        onClick={() => {
          void space.act('kindness', { day: s.day, done: !s.kindnessDone });
        }}
      >
        <Check size={16} />
        {s.kindnessDone ? 'Done today' : 'I did this'}
      </button>
    </section>
  );
}
