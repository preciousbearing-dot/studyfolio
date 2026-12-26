/* The AI services Amani will use: his own free keys, one for each service. A key is typed here once and handed to Android
   (StudyFolioAIPlugin.java), which keeps it encrypted on this phone; this screen only ever sees its last four characters. */
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { ai, clipboardText, type AiApi, type AiService } from './legacy';
import { pop, push } from './state';
import { Panel, Row } from './ui';

interface About {
  what: string;
  /** Where the key is made, and the steps there. */
  url: string;
  site: string;
  steps: string[];
  /** How its keys begin, to notice a key pasted under the wrong service. */
  starts: RegExp;
  note: string;
}

const ABOUT: Record<string, About> = {
  gemini: {
    what: 'The strongest free teacher',
    url: 'https://aistudio.google.com/apikey', site: 'aistudio.google.com',
    steps: ['Sign in with your Google account.', 'Tap Create API key, and choose a project if it asks.', 'Copy the key and come back here.'],
    starts: /^(AIza|AQ\.)/,
    note: 'Google asks that you are 18 or older. On the free plan it may use what you send to improve its products, so keep private things out of it.',
  },
  groq: {
    what: 'The fastest answers',
    url: 'https://console.groq.com/keys', site: 'console.groq.com',
    steps: ['Sign in (Google works).', 'Tap Create API Key and give it any name.', 'Copy it at once: it is shown only one time.'],
    starts: /^gsk_/,
    note: 'About 100 questions a day for each of its models.',
  },
  openrouter: {
    what: 'Many free models behind one key',
    url: 'https://openrouter.ai/settings/keys', site: 'openrouter.ai',
    steps: ['Sign in (Google works).', 'Tap Create Key. Leave the credit limit empty.', 'Copy it at once: it is shown only one time.'],
    starts: /^sk-or-/,
    note: '50 free questions a day. Amani only uses models that cost nothing. One account only: they do not allow more.',
  },
  nvidia: {
    what: 'Strong models, good as a spare',
    url: 'https://build.nvidia.com/settings/api-keys', site: 'build.nvidia.com',
    steps: ['Sign in, and confirm your phone number if it asks.', 'Tap Generate API Key.', 'Copy the key and come back here.'],
    starts: /^nvapi-/,
    note: 'Free for trying things out. It can be slow when many people use it.',
  },
  cohere: {
    what: 'Reads photos too, 1,000 answers a month',
    url: 'https://dashboard.cohere.com/api-keys', site: 'dashboard.cohere.com',
    steps: ['Sign in (Google works).', 'Under Trial keys, copy the default key or make a new one.', 'Come back here and paste it.'],
    starts: /^co_/,
    note: 'A trial key is free and for trying things out. It stops by itself when the month is used up.',
  },
  zai: {
    what: 'Free models from China, a good spare',
    url: 'https://z.ai/manage-apikey/apikey-list', site: 'z.ai',
    steps: ['Sign in (Google works).', 'Tap Create a new API key and give it any name.', 'Copy the key and come back here.'],
    starts: /^[0-9a-f]{32}\./,
    note: 'Amani only uses its three models that cost nothing.',
  },
  tavily: {
    what: 'Looks things up on the internet',
    url: 'https://app.tavily.com/home', site: 'app.tavily.com',
    steps: ['Sign in (Google works).', 'Your key is on the first page.', 'Copy it and come back here.'],
    starts: /^tvly-/,
    note: '1,000 free searches a month. It searches; it does not teach.',
  },
};

/** The services as they are now; drawn again whenever a key, a count or a test changes. */
function useAi(): { api: AiApi | null; list: AiService[]; broken: boolean } {
  const [api, setApi] = useState<AiApi | null>(null);
  const [broken, setBroken] = useState(false);
  const [, again] = useState(0);
  useEffect(() => {
    let off = () => {};
    let gone = false;
    ai().then(a => {
      if (gone) return;
      off = a.on(() => again(n => n + 1));
      setApi(a);
    }, () => !gone && setBroken(true));
    return () => { gone = true; off(); };
  }, []);
  return { api, list: api?.list() ?? [], broken };
}

function status(s: AiService): string {
  if (s.testing) return 'Testing…';
  if (!s.has) return ABOUT[s.id]?.what ?? '';
  if (s.test && !s.test.ok) return s.test.say;
  if (s.restingUntil && s.restingUntil > Date.now()) return 'Free allowance used up for now';
  const used = s.today ? `, ${s.today} asked today${s.left === undefined ? '' : `, about ${s.left} left`}` : '';
  return `${s.test?.ok ? 'Working' : 'Key saved'}${used}`;
}

export function AiKeys() {
  const { api, list, broken } = useAi();
  const [all, setAll] = useState(false);
  const having = list.filter(s => s.has);
  const testAll = async () => {
    setAll(true);
    await Promise.all(having.map(s => api!.test(s.id).catch(() => {})));
    setAll(false);
  };
  return (
    <Panel title="AI keys" id="sh-ai-title" pic="i_key">
      <p className="sh-note">Amani will think with free AI services, using keys that are yours. One is enough to start; with more, another service answers when one is busy or used up for the day.</p>
      {broken && <p className="sh-msg" role="alert">This part of the app did not load. Close the app and open it again.</p>}
      {api?.lost() && <p className="sh-msg" role="alert">The phone could not open your saved keys. Please add them again.</p>}
      {api && !api.can() && <p className="sh-msg">Keys can only be kept in the Android app.</p>}
      <div className="sh-group">
        {list.map(s => (
          <Row key={s.id} dot={!s.has ? '' : s.test && !s.test.ok ? 'bad' : 'on'} title={s.name} sub={status(s)} onClick={() => push({ kind: 'aikey', what: s.id })} />
        ))}
      </div>
      {having.length > 1 && <button className="sh-pill soft sh-ai-wide" disabled={all} onClick={testAll}>{all ? 'Testing…' : 'Test all'}</button>}
      <div className="sh-tip">
        <Icon name="key" size={20} width={1.9} />
        <span>Your keys stay on this phone, encrypted. They are never in a saved copy of your notebooks, and each one is sent only to its own service.</span>
      </div>
    </Panel>
  );
}

export function AiKey({ id }: { id: string }) {
  const { api, list } = useAi();
  const s = list.find(x => x.id === id);
  const about = ABOUT[id];
  const [key, setKey] = useState('');
  const [trouble, setTrouble] = useState('');
  const [sure, setSure] = useState(false);
  const [saving, setSaving] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  if (!about) return <Panel title="AI key" id="sh-aikey-title"><p className="sh-note">Unknown service.</p></Panel>;
  const clean = key.replace(/\s+/g, '');
  const other = Object.keys(ABOUT).find(k => k !== id && ABOUT[k].starts.test(clean));

  const saveKey = async () => {
    if (!api || saving) return;
    if (other) return setTrouble(`That looks like a ${list.find(x => x.id === other)?.name} key. Add it there instead.`);
    if (clean.length < 8) return setTrouble('That is too short to be a key. Copy the whole of it.');
    setTrouble('');
    setSaving(true);
    setKey('');               /* it does not stay on the screen */
    box.current?.blur();
    try {
      await api.setKey(id, clean);
    } catch (e) {
      setTrouble(e instanceof Error && e.message ? `${e.message}.` : 'The key could not be saved.');
    }
    setSaving(false);
  };
  const paste = async () => {
    const t = (await clipboardText()).trim();
    if (t) { setKey(t); setTrouble(''); } else setTrouble('Nothing to paste. Copy the key first.');
  };
  const remove = async () => {
    if (!sure) return setSure(true);
    try { await api?.removeKey(id); pop(); } catch { setTrouble('The key could not be removed.'); }
  };

  return (
    <Panel title={s?.name ?? ''} id="sh-aikey-title">
      {s?.has && (
        <div className="sh-group pad">
          <div className="sh-saferow">
            <span>Your key <small>{s.end ? `ends in ${s.end}` : 'saved'}</small></span>
            <button className="sh-pill soft" disabled={s.testing} onClick={() => api?.test(id).catch(() => {})}>{s.testing ? 'Testing…' : 'Test'}</button>
          </div>
        </div>
      )}
      {(s?.testing || s?.test) && (
        <p className={'sh-msg' + (s.test && !s.test.ok && !s.testing ? ' bad' : '')} role="status" aria-live="polite">
          {s.testing ? 'Asking it a real question…' : s.test!.say}
          {!s.testing && s.test?.model && <small className="sh-ai-model">Answered by {s.test.model}</small>}
        </p>
      )}

      <h3 className="sh-h">{s?.has ? 'Change the key' : 'Get your free key'}</h3>
      <ol className="sh-steps">
        <li><a className="sh-link" href={about.url} target="_blank" rel="noopener noreferrer">Open {about.site}</a></li>
        {about.steps.map(t => <li key={t}>{t}</li>)}
      </ol>
      <label className="sh-ai-key">
        <small>Paste the key here</small>
        <input ref={box} type="password" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={400} value={key} aria-label={`${s?.name ?? ''} key`} onChange={e => { setKey(e.target.value); setTrouble(''); }} onKeyDown={e => e.key === 'Enter' && saveKey()} />
      </label>
      {trouble && <p className="sh-msg bad" role="alert">{trouble}</p>}
      <div className="sh-ai-acts">
        <button className="sh-pill soft" onClick={paste}>Paste</button>
        <button className="sh-pill" disabled={!clean || saving || !api?.can()} onClick={saveKey}>{saving ? 'Saving…' : 'Save and test'}</button>
      </div>
      <p className="sh-note">{about.note}</p>
      {s?.has && <button className="sh-link danger sh-ai-wide" onClick={remove}>{sure ? 'Tap again to remove this key' : 'Remove this key'}</button>}
    </Panel>
  );
}
