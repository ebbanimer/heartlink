import { createPlay, applyPlay, viewPlay, settlePlay } from './play/engine';
import type { PlayData } from './play/types';
import { useEffect, useRef, useState } from 'react';
import {
  request,
  readToken,
  storeToken,
  clearToken,
  cacheState,
  readCache,
  RequestError,
} from './api';
import {
  DEFAULT_PREFERENCES,
  DEFAULT_REMINDER,
  EMPTY_GAME,
  type SpaceState,
  type Seat,
} from './types';
import { dailyQuestion, localDay, nextGame } from './logic';
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
function preview(): SpaceState {
  const day = localDay(new Date(), zone());
  return {
    self: { id: 'preview', seat: 0, name: 'You' },
    members: [
      { seat: 0, name: 'You' },
      { seat: 1, name: 'Partner' },
    ],
    preferences: { ...DEFAULT_PREFERENCES, timezone: zone() },
    day,
    question: dailyQuestion(day),
    answer: '',
    partnerAnswer: null,
    partnerAnswered: false,
    discussed: false,
    game: { version: 0, data: EMPTY_GAME() },
    reminder: { ...DEFAULT_REMINDER, timezone: zone() },
    pushPublicKey: null,
  };
}
export function useSpace(pollMilliseconds = 10000) {
  const filePreview =
    typeof location !== 'undefined' && location.protocol === 'file:';
  const [token, setToken] = useState(readToken),
    [state, setState] = useState<SpaceState | null>(() =>
      filePreview ? preview() : readCache(readToken()),
    ),
    [demo, setDemo] = useState(filePreview),
    [error, setError] = useState(''),
    [online, setOnline] = useState(filePreview),
    [busy, setBusy] = useState(false),
    [invite, setInvite] = useState(() => {
      try {
        return localStorage.getItem('hartlink-live-invite') ?? '';
      } catch {
        return '';
      }
    });
  const revision = useRef(0),
    refreshing = useRef(false);
  const lock = useRef(false),
    demoAnswers = useRef(['', '']);
  const demoPlays = useRef<Record<string, { data: PlayData; version: number }>>(
    {},
  );
  const demoImages = useRef<Record<string, string>>({}),
    demoStyles = useRef(['words', 'words']);
  async function refresh() {
    if (!token || lock.current || refreshing.current || demo) return;
    refreshing.current = true;
    const stamp = revision.current;
    try {
      const next = await request('state', token);
      if (stamp !== revision.current) return;
      setState(next);
      cacheState(token, next);
      setOnline(true);
      setError('');
      if (next.members.length === 2) {
        setInvite('');
        localStorage.removeItem('hartlink-live-invite');
      }
    } catch (e) {
      if (stamp !== revision.current) return;
      setOnline(false);
      setError((e as Error).message);
      if (e instanceof RequestError && e.status === 401) {
        clearToken();
        setState(null);
        setToken('');
      }
    } finally {
      refreshing.current = false;
    }
  }
  useEffect(() => {
    if (!token || demo) return;
    void refresh();
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, pollMilliseconds);
    const wake = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(tick);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [token, demo, pollMilliseconds]);
  async function connect(
    mode: 'create' | 'join' | 'restore',
    name: string,
    value: string,
  ) {
    if (lock.current) return;
    lock.current = true;
    revision.current++;
    setBusy(true);
    setError('');
    try {
      let nextToken = value;
      if (mode !== 'restore') {
        const result = await request<{ token: string; invite?: string }>(
          mode,
          '',
          mode === 'create'
            ? { name, timezone: zone() }
            : { name, invite: value },
        );
        nextToken = result.token;
        if (result.invite) {
          setInvite(result.invite);
          localStorage.setItem('hartlink-live-invite', result.invite);
        }
      }
      storeToken(nextToken);
      setState(null);
      setToken(nextToken);
      setOnline(false);
      if (location.hash) history.replaceState(null, '', location.pathname);
      const next = await request('state', nextToken);
      setState(next);
      cacheState(nextToken, next);
      setOnline(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function act(path: string, body: unknown = {}, method = 'POST') {
    if (lock.current || !state) return false;
    setError('');
    lock.current = true;
    revision.current++;
    setBusy(true);
    try {
      if (demo) {
        if (path === 'play') {
          const b = body as any,
            now = Date.now();
          if (b.kind === 'start') {
            const old = demoPlays.current[b.gameId];
            if (old && settlePlay(old.data, now).status !== 'completed')
              throw Error('Continue or end the open session first.');
            demoPlays.current[b.gameId] = {
              data: createPlay(b.gameId, b.category, now, {
                excludeIds: old?.data.deck.map((card) => card.id),
                missionHours: b.missionHours,
                custom: b.custom,
              }),
              version: 0,
            };
          } else {
            const entry = Object.entries(demoPlays.current).find(
              ([, v]) => v.data.id === b.sessionId,
            );
            if (!entry) throw Error('Session not found.');
            if (b.kind === 'delete') delete demoPlays.current[entry[0]];
            else {
              entry[1].data = applyPlay(entry[1].data, state.self.seat, b, now);
              entry[1].version++;
            }
          }
          setState({
            ...state,
            playSessions: Object.values(demoPlays.current).map((v) =>
              viewPlay(v.data, state.self.seat, v.version, now),
            ),
          });
        } else if (path === 'play-report') {
          /* Local preview only; the UI discloses this. */
        } else if (path === 'events') {
          const event = {
            ...(body as any),
            id: (body as any).id ?? crypto.randomUUID(),
          };
          setState({
            ...state,
            events: [
              ...(state.events ?? []).filter((v) => v.id !== event.id),
              event,
            ],
          });
        } else if (path === 'event-delete')
          setState({
            ...state,
            events: (state.events ?? []).filter(
              (v) => v.id !== (body as any).id,
            ),
          });
        else if (path === 'photos') {
          const id = crypto.randomUUID();
          demoImages.current[id] = (body as any).image;
          setState({
            ...state,
            photos: [
              { id, caption: (body as any).caption, date: (body as any).date },
              ...(state.photos ?? []),
            ],
          });
        } else if (path === 'photo-delete') {
          delete demoImages.current[(body as any).id];
          setState({
            ...state,
            photos: (state.photos ?? []).filter(
              (v) => v.id !== (body as any).id,
            ),
          });
        } else if (path === 'appreciation') {
          demoStyles.current[state.self.seat] = (body as any).style;
          setState({ ...state, appreciationStyle: (body as any).style });
        } else if (path === 'kindness')
          setState({ ...state, kindnessDone: (body as any).done });
        else if (path === 'answer') {
          demoAnswers.current[state.self.seat] = (body as any).text;
          setState({
            ...state,
            answer: (body as any).text,
            partnerAnswered: !!demoAnswers.current[1 - state.self.seat],
            partnerAnswer: demoAnswers.current[1 - state.self.seat] || null,
          });
        } else if (path === 'discussed')
          setState({ ...state, discussed: (body as any).done });
        else if (path === 'preferences')
          setState({
            ...state,
            preferences: body as SpaceState['preferences'],
          });
        else if (path === 'game') {
          const data = nextGame(state.game.data, state.self.seat, body as any);
          setState({
            ...state,
            game: { version: state.game.version + 1, data },
          });
        } else throw Error('This preview does not sync or send notifications.');
        return true;
      }
      const next = await request<any>(path, token, body, method);
      if (next.self) {
        setState(next);
        cacheState(token, next);
        setOnline(true);
      } else if (path === 'invite') {
        setInvite(next.invite);
        localStorage.setItem('hartlink-live-invite', next.invite);
      }
      return true;
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof RequestError && (e.status === 0 || e.status >= 500))
        setOnline(false);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function disconnect() {
    revision.current++;
    clearToken();
    setState(null);
    setToken('');
    setInvite('');
    setDemo(false);
    setOnline(false);
    setError('');
  }
  function startDemo() {
    revision.current++;
    setState(preview());
    setDemo(true);
    setError('');
    setOnline(true);
  }
  function switchPreview(seat: Seat) {
    if (!state || !demo) return;
    setState({
      ...state,
      self: { ...state.self, seat, name: seat === 0 ? 'You' : 'Partner' },
      playSessions: Object.values(demoPlays.current).map((v) =>
        viewPlay(v.data, seat, v.version, Date.now()),
      ),
      appreciationStyle: demoStyles.current[seat] as any,
      partnerAppreciationStyle: demoStyles.current[1 - seat] as any,
      answer: demoAnswers.current[seat],
      partnerAnswered: !!demoAnswers.current[1 - seat],
      partnerAnswer: demoAnswers.current[seat]
        ? demoAnswers.current[1 - seat] || null
        : null,
    });
  }
  return {
    state,
    token,
    error,
    setError,
    online,
    busy,
    invite,
    demo,
    refresh,
    connect,
    act,
    disconnect,
    startDemo,
    switchPreview,
    loadPhoto: async (id: string) =>
      demo
        ? { image: demoImages.current[id] }
        : request<{ image: string }>('photos/' + id, token),
  };
}
export type Space = ReturnType<typeof useSpace>;
