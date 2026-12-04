import { PartnerReady } from './play/PartnerReady';
import { InvitePartner } from './InvitePartner';
import { ThemeToggle } from './ThemeControls';
import { useState } from 'react';
import {
  Heart,
  Gamepad2,
  MapPin,
  MessageCircle,
  Users,
  ChevronRight,
  Download,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { useSpace, type Space } from './useSpace';
import { TEXT as T } from './copy';
import { Today, Conversation } from './Today';
import { Games } from './Games';
import { Dates } from './DatesScreen';
import { OurSpace } from './OurSpace';
import { QuestionCards } from './QuestionCards';
const icons = [Heart, MapPin, MessageCircle, Gamepad2, Users];
function invitation(value: string) {
  try {
    const url = new URL(value);
    return new URLSearchParams(url.hash.slice(1)).get('join') ?? value;
  } catch {
    return value.trim();
  }
}
export function App() {
  const [tab, setTab] = useState(0);
  const space = useSpace(tab === 3 ? 2000 : 10000),
    [install, setInstall] = useState(false),
    [conversation, setConversation] = useState(() =>
      new URLSearchParams(location.search).has('conversation'),
    );
  return (
    <div className="app">
      <header>
        <button
          className="brand"
          onClick={() => {
            setTab(0);
            setConversation(false);
          }}
        >
          {T.brand}
          <span>♥</span>
        </button>
        <div className="app-header-tools">
          <ThemeToggle />
          <button
            className="icon-button"
            aria-label={T.showInstall}
            onClick={() => setInstall(true)}
          >
            <Download size={20} />
          </button>
        </div>
      </header>
      {space.demo && <div className="notice preview">{T.previewNotice}</div>}
      {space.error && (
        <div className="notice error" role="alert">
          {space.error}
          <button
            onClick={() => {
              void space.refresh();
            }}
            aria-label={T.retry}
          >
            <RefreshCw size={16} />
          </button>
        </div>
      )}
      {space.state && (
        <PartnerReady
          space={space}
          open={() => {
            setTab(3);
            setConversation(false);
          }}
        />
      )}
      {space.state ? (
        <>
          <div className="connection">
            <i className={space.online ? 'online' : ''} />
            {space.online
              ? space.state.members.length < 2
                ? T.waitingConnection
                : T.connected
              : T.offline}
            {!space.online && <WifiOff size={13} />}
          </div>
          <main>
            {!space.demo && space.state.members.length < 2 && tab !== 4 && (
              <InvitePartner space={space} />
            )}
            {tab === 0 ? (
              conversation ? (
                <Conversation close={() => setConversation(false)} />
              ) : (
                <Today
                  space={space}
                  play={() => setTab(3)}
                  dates={() => setTab(1)}
                  conversation={() => setConversation(true)}
                />
              )
            ) : tab === 1 ? (
              <Dates space={space} />
            ) : tab === 2 ? (
              <QuestionCards />
            ) : tab === 3 ? (
              <Games space={space} />
            ) : (
              <OurSpace space={space} />
            )}
          </main>
          <nav aria-label="Main navigation">
            {T.tabs.map((label, index) => {
              const Icon = icons[index];
              return (
                <button
                  key={label}
                  className={tab === index ? 'active' : ''}
                  aria-current={tab === index ? 'page' : undefined}
                  onClick={() => {
                    setTab(index);
                    setConversation(false);
                  }}
                >
                  <Icon size={21} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </>
      ) : (
        <main>
          <Onboarding space={space} />
        </main>
      )}
      {install && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
          >
            <h2 id="install-title">{T.showInstall}</h2>
            <p>{T.installSteps}</p>
            <button
              className="primary"
              autoFocus
              onClick={() => setInstall(false)}
            >
              {T.close}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
function Onboarding({ space }: { space: Space }) {
  const [mode, setMode] = useState<'create' | 'join' | 'restore'>(() =>
      location.hash.includes('join=') ? 'join' : 'create',
    ),
    [name, setName] = useState(''),
    [value, setValue] = useState(
      () => new URLSearchParams(location.hash.slice(1)).get('join') ?? '',
    );
  return (
    <section className="welcome">
      <div className="welcome-mark">
        <Heart size={48} />
      </div>
      <h1>
        {mode === 'join'
          ? T.joinTitle
          : mode === 'restore'
            ? T.restore
            : T.signupTitle}
      </h1>
      <p className="subtitle">{mode === 'join' ? T.joinHelp : T.signupBody}</p>
      <div className="segments">
        {(['create', 'join'] as const).map((m) => (
          <button
            key={m}
            className={mode === m ? 'selected' : ''}
            onClick={() => {
              setMode(m);
              setValue('');
            }}
          >
            {m === 'create' ? T.create : T.join}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void space.connect(
            mode,
            name,
            mode === 'join' ? invitation(value) : value.trim(),
          );
        }}
      >
        {mode !== 'restore' && (
          <label>
            {T.name}
            <input
              required
              maxLength={40}
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        {mode !== 'create' && (
          <label>
            {mode === 'join' ? T.invite : T.access}
            <input
              required
              type={mode === 'restore' ? 'password' : 'text'}
              autoCapitalize="none"
              autoCorrect="off"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={space.busy}>
          {space.busy
            ? T.connecting
            : mode === 'create'
              ? T.create
              : mode === 'join'
                ? T.join
                : T.restore}
          <ChevronRight size={17} />
        </button>
      </form>
      <p className="hint">{T.signupPrivacy}</p>
      <button
        className="text-button"
        onClick={() => {
          setMode('restore');
          setValue('');
        }}
      >
        {T.restore}
      </button>
      <p className="hint install-tip">{T.install}</p>
      <button className="text-button subtle" onClick={space.startDemo}>
        {T.preview}
      </button>
    </section>
  );
}
