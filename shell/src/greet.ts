/* The greeting on Home: six parts of the day, each with its own lines and questions, plus special moments.
   A new line each time the app opens (never the same twice in a row); it stays put while Home is showing.
   Works offline; the question uses what he was last writing in. */

interface Band {
  key: string;
  from: number;
  to: number;
  label: string;
  icon: string;
  lines: string[];
  asks: string[];
}

const MOON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z';
export const BANDS: readonly Band[] = [
  {
    key: 'late', from: 0, to: 4, label: 'After midnight', icon: MOON + 'M17 3v3M15.5 4.5h3',
    lines: ['Still up, {name}?', 'Hello, night owl.', 'Burning the midnight oil, {name}?', "The world is asleep. Your maths isn't.", 'Quiet hours, clear head.', "Still up, {name}? Let's make it count.", 'Welcome, midnight scholar.'],
    asks: ['One problem, then sleep?', "What's keeping you up: a question or a test?", 'Shall we finish one topic before bed?', 'Short and sharp tonight?'],
  },
  {
    key: 'dawn', from: 4, to: 6, label: 'Before sunrise', icon: 'M4 18h16M7 14a5 5 0 0 1 10 0M12 4v4M5 9l1.5 1.5M19 9l-1.5 1.5M9 6l3-3 3 3',
    lines: ['Welcome, early bird.', 'Up before the sun, {name}.', 'First light, {name}.', 'You are early, {name}.', 'The early hours are yours.', 'First light, fresh mind.', 'Good morning, early riser.'],
    asks: ["What shall we tackle while it's quiet?", 'A little revision before school?', 'Ready for a fresh page?'],
  },
  {
    key: 'morning', from: 6, to: 12, label: 'Morning',
    icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    lines: ['Good morning, {name}.', 'A fresh page, {name}.', 'Rise and solve.', 'Fresh page, fresh start.', 'Akara, tea and a little algebra?', 'Morning, scholar.', 'A bright morning for maths, {name}.'],
    asks: ['What are we studying today?', 'Which topic comes first?', 'Shall we pick up where you stopped?', 'What did your teacher start this week?'],
  },
  {
    key: 'afternoon', from: 12, to: 17, label: 'Afternoon',
    icon: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2',
    lines: ['Good afternoon, {name}.', 'Back from school, {name}?', 'The best half of the day, {name}.', 'Afternoon focus mode.', 'Half the day done. The best half is next.', 'Welcome back, {name}.'],
    asks: ['What did you learn in class today?', 'Any homework to tackle?', "Want to try today's questions?"],
  },
  {
    key: 'evening', from: 17, to: 21, label: 'Evening', icon: 'M4 18h16M7 14a5 5 0 0 1 10 0M12 4v4M5 9l1.5 1.5M19 9l-1.5 1.5M9 7l3 3 3-3',
    lines: ['Good evening, {name}.', 'The day is yours again, {name}.', 'Evening study hour.', 'Homework time, {name}?', "The day's winding down. Your mind isn't.", 'Evening, scholar.'],
    asks: ["What's on tonight's list?", 'Homework or revision?', 'Shall we finish {last}?'],
  },
  {
    key: 'night', from: 21, to: 24, label: 'Night', icon: MOON,
    lines: ['Night shift, {name}?', 'Quiet night, {name}.', 'Quiet night, steady mind.', 'Late study session?', 'Good to see you tonight, {name}.', 'The house is quiet. Perfect for maths.'],
    asks: ['One more topic before bed?', 'A quick revision before sleep?', 'What shall we close the day with?'],
  },
];

export interface Greeting {
  icon: string;
  date: string;
  /** The headline in three parts: before the name, the name (italic gold), after it. */
  a: string;
  n: string;
  b: string;
  q: string;
  key: string;
}

export interface GreetContext {
  now: Date;
  /** First name, or '' (then no line with a name is used). */
  name: string;
  /** The notebook last written in, and when (ms). */
  last?: { title: string; at: number };
  /** The key of the previous greeting, so it is not repeated. */
  previous?: string;
  random?: () => number;
}

export const bandOf = (h: number): number => Math.max(0, BANDS.findIndex(b => h >= b.from && h < b.to));

/** Special moments that can replace the headline or the question. */
function specials(c: GreetContext): { line?: string; ask?: string }[] {
  const d = c.now, day = d.getDay(), h = d.getHours(), out: { line?: string; ask?: string }[] = [];
  const since = c.last ? d.getTime() - c.last.at : Infinity;
  if (c.last && since < 30 * 60000) out.push({ line: c.name ? 'Welcome back, {name}.' : 'Welcome back.', ask: `Carry on with ${c.last.title}?` });
  if (c.last && since > 7 * 86400000) out.push({ line: "It's been a while, {name}.", ask: 'Your notebooks kept your place.' });
  if (h >= 1 && h < 4) out.push({ ask: 'Sleep helps you keep what you learn. A short session tonight?' });
  if (day === 1 && h >= 5 && h < 12) out.push({ line: c.name ? 'New week, new pages, {name}.' : 'New week, new pages.' });
  if (day === 5 && h >= 12) out.push({ line: 'Friday. Finish the week strong, {name}.' });
  if (day === 6 && h >= 7) out.push({ line: 'Happy Saturday, {name}. Weekend scholar mode.' });
  if (day === 0 && h >= 17) out.push({ ask: 'Sunday prep for the week ahead?' });
  return out;
}

const usable = (line: string, name: string) => name || !line.includes('{name}');

export function greet(c: GreetContext): Greeting {
  const rnd = c.random ?? Math.random;
  const bi = bandOf(c.now.getHours()), band = BANDS[bi];
  /* the greeting is to him: when his name is known, a line with it */
  const lines = band.lines.filter(l => (c.name ? l.includes('{name}') : usable(l, '')));
  const asks = band.asks.filter(a => !a.includes('{last}') || c.last).map(a => a.replace('{last}', c.last?.title ?? ''));
  let li = Math.floor(rnd() * lines.length), ai = Math.floor(rnd() * asks.length);
  /* never the same headline twice in a row */
  if (c.previous === `${band.key}-${li}` && lines.length > 1) li = (li + 1) % lines.length;
  let line = lines[li], ask = asks[ai], key = `${band.key}-${li}`;
  /* a special line that needs a name is dropped when there is none; its question still counts */
  const sp = specials(c)
    .map(s => (s.line && !usable(s.line, c.name) ? { ask: s.ask } : s))
    .filter(s => s.line || s.ask);
  if (sp.length && rnd() < 0.5) {
    const s = sp[Math.floor(rnd() * sp.length)];
    if (s.line && c.previous !== 'sp-' + s.line) {
      line = s.line;
      key = 'sp-' + s.line;
    }
    if (s.ask) ask = s.ask;
  }
  const parts = line.split('{name}');
  return {
    icon: band.icon,
    date: c.now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    a: parts[0],
    n: parts.length > 1 ? c.name : '',
    b: parts.length > 1 ? parts[1] : '',
    q: ask,
    key,
  };
}
