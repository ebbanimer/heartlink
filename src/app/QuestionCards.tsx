import additionalCards from './content/conversations.json';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react';
import { questions } from './logic';
type TopicId = keyof typeof additionalCards;
export const CONVERSATION_THEMES: {
  id: TopicId;
  label: string;
  icon: string;
}[] = [
  { id: 'deep', label: 'Deep', icon: '🌙' },
  { id: 'funny', label: 'Funny', icon: '😄' },
  { id: 'financial', label: 'Money', icon: '🪙' },
  { id: 'would-you-rather', label: 'Would you rather', icon: '↔' },
  { id: 'future', label: 'Our future', icon: '🌱' },
  { id: 'memories', label: 'Memories', icon: '📷' },
];
export function conversationDeck(theme: TopicId) {
  return additionalCards[theme] ?? questions;
}
export function QuestionCards() {
  const [theme, setTheme] = useState<TopicId | null>(null),
    [index, setIndex] = useState(0);
  const selected = CONVERSATION_THEMES.find((v) => v.id === theme),
    deck = theme ? conversationDeck(theme) : [];
  return (
    <>
      <h1>Let’s talk.</h1>
      <p className="subtitle">Pick a theme. Talk in person or on a call.</p>
      {!theme ? (
        <div className="topic-grid">
          {CONVERSATION_THEMES.map((v) => (
            <button
              key={v.id}
              className="simple-card"
              onClick={() => {
                setTheme(v.id);
                setIndex(0);
              }}
            >
              <span>{v.icon}</span>
              <strong>{v.label}</strong>
              <small>{conversationDeck(v.id).length} cards</small>
            </button>
          ))}
        </div>
      ) : (
        <>
          <button className="text-button" onClick={() => setTheme(null)}>
            <ArrowLeft size={16} />
            All themes
          </button>
          <section className="daily-card conversation-card">
            <small>
              {selected?.label} · {index + 1} / {deck.length}
            </small>
            <h2>{deck[index]}</h2>
            <button
              className="primary"
              onClick={() => setIndex((index + 1) % deck.length)}
            >
              Next card
              <ArrowRight size={17} />
            </button>
            <button
              className="text-button"
              onClick={() =>
                setIndex(
                  (index +
                    1 +
                    Math.floor(Math.random() * Math.max(1, deck.length - 1))) %
                    deck.length,
                )
              }
            >
              <Shuffle size={16} />
              Shuffle
            </button>
          </section>
        </>
      )}
    </>
  );
}
