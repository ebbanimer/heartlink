import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { TEXT as T } from './copy';
import { dateIdeas, mapsLink, dateSearchQuery } from './dates';
import type { Space } from './useSpace';
import type { Preferences } from './types';
export function Dates({ space }: { space: Space }) {
  const s = space.state!,
    [preferences, setPreferences] = useState(false),
    ideas = dateIdeas(s.preferences);
  const ownCity =
    s.preferences.distance && s.self.seat === 1
      ? s.preferences.partnerCity
      : s.preferences.city;
  const otherCity =
    s.self.seat === 1 ? s.preferences.city : s.preferences.partnerCity;
  return (
    <>
      <h1>{T.dates}</h1>
      <div className="date-toolbar">
        <span>
          <MapPin size={15} />
          {s.preferences.distance ? 'Long distance' : ownCity || T.city}
        </span>
        <button
          className="text-button"
          onClick={() => setPreferences(!preferences)}
        >
          {preferences ? T.close : T.preferencesButton}
        </button>
      </div>
      {preferences && (
        <PreferencesForm
          key={JSON.stringify(s.preferences)}
          space={space}
          close={() => setPreferences(false)}
        />
      )}
      <p className="hint">{T.dateHint}</p>
      <p className="hint" role="status">
        {ideas.length} {T.matchingIdeas} ·{' '}
        {
          T.budgetLabels[
            s.preferences.budget === 'free' ? 'low' : s.preferences.budget
          ]
        }{' '}
        ·{' '}
        {s.preferences.interests.length
          ? s.preferences.interests
              .map(
                (id) => T.interestLabels[id as keyof typeof T.interestLabels],
              )
              .join(', ')
          : T.allInterests}
      </p>
      {!ideas.length && (
        <section className="simple-card">
          <p>{T.noDateMatches}</p>
          <button className="secondary" onClick={() => setPreferences(true)}>
            {T.preferencesButton}
          </button>
        </section>
      )}
      <div className="date-list">
        {ideas.map((idea) => (
          <article className="date-card" key={idea.id}>
            <div className="date-emoji">{idea.emoji}</div>
            <div>
              <small>
                {
                  T.interestLabels[
                    idea.interest as keyof typeof T.interestLabels
                  ]
                }{' '}
                · {T.costLabels[idea.cost]}
              </small>
              <h2>{idea.title}</h2>
              <p>{idea.description}</p>
              {idea.query &&
                (ownCity ? (
                  <a
                    className="place-link"
                    href={mapsLink(
                      dateSearchQuery(idea, s.preferences),
                      ownCity,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {T.findPlaces} · {ownCity} ↗
                  </a>
                ) : (
                  <button
                    className="text-button"
                    onClick={() => setPreferences(true)}
                  >
                    {T.setCity}
                  </button>
                ))}
              {idea.query && idea.distance && otherCity && (
                <a
                  className="place-link"
                  href={mapsLink(
                    dateSearchQuery(idea, s.preferences),
                    otherCity,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {T.findPlaces} · {otherCity} ↗
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      <p className="hint">{T.mapsNote}</p>
    </>
  );
}
function PreferencesForm({
  space,
  close,
}: {
  space: Space;
  close: () => void;
}) {
  const [p, setP] = useState<Preferences>({
    ...space.state!.preferences,
    budget:
      space.state!.preferences.budget === 'free'
        ? 'low'
        : space.state!.preferences.budget,
  });
  return (
    <form
      className="simple-card settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await space.act('preferences', p, 'PATCH')) close();
      }}
    >
      <h2>{T.preferences}</h2>
      <label>
        {T.city}
        <input
          maxLength={100}
          value={
            p.distance && space.state!.self.seat === 1 ? p.partnerCity : p.city
          }
          placeholder="e.g. Paris"
          onChange={(e) =>
            setP({
              ...p,
              [p.distance && space.state!.self.seat === 1
                ? 'partnerCity'
                : 'city']: e.target.value,
            })
          }
        />
      </label>
      <label className="toggle-label">
        <input
          type="checkbox"
          checked={p.distance}
          onChange={(e) => setP({ ...p, distance: e.target.checked })}
        />
        {T.longDistance}
      </label>
      {p.distance && (
        <label>
          {T.partnerCity}
          <input
            maxLength={100}
            value={space.state!.self.seat === 1 ? p.city : p.partnerCity}
            onChange={(e) =>
              setP({
                ...p,
                [space.state!.self.seat === 1 ? 'city' : 'partnerCity']:
                  e.target.value,
              })
            }
          />
        </label>
      )}
      <label>
        {T.budget}
        <select
          value={p.budget}
          onChange={(e) =>
            setP({ ...p, budget: e.target.value as Preferences['budget'] })
          }
        >
          {Object.entries(T.budgetLabels).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>{T.interests}</legend>
        <div className="interest-chips">
          {Object.entries(T.interestLabels).map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-pressed={p.interests.includes(id)}
              className={p.interests.includes(id) ? 'selected' : ''}
              onClick={() =>
                setP({
                  ...p,
                  interests: p.interests.includes(id)
                    ? p.interests.filter((v) => v !== id)
                    : [...p.interests, id],
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        {T.timezone}
        <input
          required
          value={p.timezone}
          onChange={(e) => setP({ ...p, timezone: e.target.value })}
        />
      </label>
      <p className="hint">{T.questionTimezone}</p>
      <button className="primary" disabled={space.busy || !space.online}>
        {T.savePreferences}
      </button>
    </form>
  );
}
