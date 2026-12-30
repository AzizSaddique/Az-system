import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * VoiceAgentPage — Aziz's own voice agent demo, added as a NEW page.
 * Fictional business only: RapidFlow Plumbing (Demo).
 * Brain: own booking state machine in this file (no third-party voice platform).
 * Ears/mouth: browser Web Speech API (Chrome/Edge). Typed fallback included.
 * Existing portfolio files are not modified by this page.
 */

type Line = { who: 'agent' | 'customer'; text: string };
type Stage = 'idle' | 'issue' | 'urgency' | 'nameArea' | 'slot' | 'booked' | 'done';

const BUSINESS = {
  name: 'RapidFlow Plumbing (Demo)',
  slots: ['8:00 AM', '10:30 AM'],
};

const STEPS = ['Call answered', 'Issue understood', 'Urgency checked', 'Name & area', 'Slot booked'];

export default function VoiceAgentPage() {
  const [lines, setLines] = useState<Line[]>([]);
  const [stage, setStage] = useState<Stage>('idle');
  const [status, setStatus] = useState('Owner is asleep. Agent is ready.');
  const [typed, setTyped] = useState('');
  const [lead, setLead] = useState<Record<string, string>>({});
  const [handover, setHandover] = useState(false);
  const stageRef = useRef<Stage>('idle');
  const leadRef = useRef<Record<string, string>>({});
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.title;
    document.title = 'Voice AI Agent Demo | Muhammad Aziz Saddique';
    return () => { document.title = previous; };
  }, []);

  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const setStageBoth = (s: Stage) => { stageRef.current = s; setStage(s); };
  const setField = (k: string, v: string) => {
    leadRef.current = { ...leadRef.current, [k]: v };
    setLead(leadRef.current);
  };

  const speak = useCallback((text: string) => new Promise<void>((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 1.02;
    u.onend = () => resolve(); u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  }), []);

  const agentSay = useCallback(async (text: string) => {
    setLines((l) => [...l, { who: 'agent', text }]);
    setStatus('Agent speaking…');
    await speak(text);
    setStatus(stageRef.current === 'done' ? 'Call complete · job booked' : 'Your turn — speak or type below');
  }, [speak]);

  const handleCustomer = useCallback(async (raw: string) => {
    const text = raw.trim(); if (!text) return;
    const t = text.toLowerCase();
    setLines((l) => [...l, { who: 'customer', text }]);
    const s = stageRef.current;

    if (/price|cost|charge|rate/.test(t) && s !== 'issue') {
      setHandover(true);
      return agentSay("The technician will confirm the exact price after inspecting it — I don't want to guess wrong. I've noted your question for the owner. Anything else?");
    }
    if (s === 'issue') {
      setField('issue', /heater/.test(t) ? 'Leaking water heater' : /drain|blocked|clog/.test(t) ? 'Blocked drain' : /leak|pipe/.test(t) ? 'Leak / pipe issue' : text);
      setStageBoth('urgency');
      return agentSay('Sorry to hear that. Is the water shut off, or is it still leaking?');
    }
    if (s === 'urgency') {
      const emergency = (/urgent|emergency|still|flowing|everywhere|flood|burst/.test(t) && !/not urgent|shut|stopped/.test(t))
        || (/^yes/.test(t) && /leak|urgent/.test(t));
      setField('urgency', emergency ? 'Emergency tonight' : 'Not emergency tonight');
      setStageBoth('nameArea');
      return agentSay(emergency
        ? "That sounds urgent. I'll flag this as an emergency for tonight. Can I take your name and area?"
        : "Okay, that's not an emergency tonight, but it should be first thing tomorrow. Can I take your name and area?");
    }
    if (s === 'nameArea') {
      const named = text.match(/(?:i am|i'm|my name is|name is)\s+([A-Za-z]+)/i);
      const comma = text.match(/^([A-Za-z]+)\s*,\s*(.+)$/);
      const plain = text.match(/^([A-Za-z]+)\s+(?:in|from|near)\s+(.+)$/i);
      if (named) setField('name', named[1][0].toUpperCase() + named[1].slice(1));
      else if (comma) setField('name', comma[1][0].toUpperCase() + comma[1].slice(1));
      else if (plain) setField('name', plain[1][0].toUpperCase() + plain[1].slice(1));
      const area = comma ? comma[2] : plain ? plain[2] : text.match(/(?:in|from|near)\s+([A-Za-z ]+)$/i)?.[1];
      setField('area', (area || text).trim());
      setStageBoth('slot');
      const who = leadRef.current.name ? `Thanks ${leadRef.current.name}. ` : 'Thanks. ';
      return agentSay(`${who}I have tomorrow at ${BUSINESS.slots[0]} or ${BUSINESS.slots[1]}. Which works better?`);
    }
    if (s === 'slot') {
      const slot = /10|ten/.test(t) ? BUSINESS.slots[1] : /8|eight/.test(t) ? BUSINESS.slots[0] : null;
      if (!slot) return agentSay(`Sorry, I have two slots: tomorrow ${BUSINESS.slots[0]} or ${BUSINESS.slots[1]}. Which one should I book?`);
      setField('slot', `Tomorrow · ${slot}`); setField('confirm', 'Text sent (demo)');
      setStageBoth('booked');
      return agentSay(`Booked for ${slot} tomorrow. You'll get a confirmation text now, and the technician will call before arriving. Anything else?`);
    }
    if (/thank|bye|that's all|no thanks/.test(t)) {
      setStageBoth('done');
      return agentSay(`You're welcome${leadRef.current.name ? `, ${leadRef.current.name}` : ''}. See you tomorrow.`);
    }
    return agentSay("I've noted that for the owner. Anything else I can help with?");
  }, [agentSay]);

  const listen = useCallback(() => {
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SR) { setStatus('Mic speech is not available in this browser — type below'); return; }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const rec = new (SR as new () => {
      lang: string; interimResults: boolean;
      onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      start: () => void;
    })();
    rec.lang = 'en-US'; rec.interimResults = false;
    setStatus('Listening… speak now');
    rec.onresult = (e) => { void handleCustomer(e.results[0][0].transcript).then(() => {
      if (stageRef.current !== 'done' && stageRef.current !== 'idle') listen();
    }); };
    rec.onerror = (e) => setStatus(`Mic error (${e.error}) — type below or press mic again`);
    try { rec.start(); } catch { setStatus('Mic could not start — type below'); }
  }, [handleCustomer]);

  const start = useCallback(async () => {
    setLines([]); setLead({}); leadRef.current = {}; setHandover(false);
    setStageBoth('issue');
    await agentSay(`Thanks for calling ${BUSINESS.name.replace(' (Demo)', '')}, this is the automated assistant. How can I help?`);
    listen();
  }, [agentSay, listen]);

  const sendTyped = () => {
    const v = typed.trim(); if (!v) return;
    setTyped('');
    if (stageRef.current === 'idle' || stageRef.current === 'done') {
      setLines([]); setLead({}); leadRef.current = {}; setHandover(false);
      setStageBoth('issue');
      void agentSay(`Thanks for calling ${BUSINESS.name.replace(' (Demo)', '')}, this is the automated assistant. How can I help?`)
        .then(() => handleCustomer(v));
    } else {
      void handleCustomer(v);
    }
  };

  const stepIndex = stage === 'idle' ? 0 : stage === 'issue' ? 1 : stage === 'urgency' ? 2
    : stage === 'nameArea' ? 3 : stage === 'slot' ? 4 : 5;

  const field = (label: string, value?: string) => (
    <div className="flex items-center justify-between gap-4 border-b border-on-surface/10 py-3 last:border-0">
      <span className="text-sm text-on-surface/55">{label}</span>
      <b className={`text-right text-sm ${value ? '' : 'font-normal text-on-surface/35'}`}>{value || 'Waiting…'}</b>
    </div>
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-8 font-sans text-on-surface sm:pt-12">
      <div className="relative overflow-hidden rounded-[2rem] border border-secondary/25 bg-gradient-to-br from-secondary/20 via-surface to-surface p-6 shadow-xl sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-secondary/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-secondary">Voice AI Agent · Live Demo</p>
            <h1 className="mt-3 text-4xl sm:text-5xl lg:text-display-2xl font-bold tracking-tight">11pm Call →<br />Booked Job</h1>
            <p className="mt-3 text-on-surface/65">
              The owner is asleep. A customer calls. My voice agent answers, understands the problem,
              checks urgency, books a real slot — and never guesses a price.
            </p>
            <p className="mt-2 text-sm font-semibold">Built by Muhammad Aziz · my own code, no rented voice platform</p>
          </div>
          <span className="rounded-full border border-secondary bg-surface/70 px-3 py-1 font-mono text-xs font-bold tracking-wider text-secondary">
            DEMO · FICTIONAL BUSINESS
          </span>
        </div>
        <div className="relative mt-7 flex flex-wrap gap-3">
          <button onClick={() => (stage === 'idle' || stage === 'done' ? void start() : listen())}
            className="rounded-2xl bg-secondary px-6 py-3.5 font-bold text-surface shadow-lg transition hover:scale-[1.02]">
            {stage === 'idle' || stage === 'done' ? 'Talk to my agent' : 'Speak now'}
          </button>
          <a href="/contact"
            className="rounded-2xl border-2 border-secondary px-6 py-3.5 font-bold text-secondary transition hover:bg-secondary hover:text-surface">
            Want this for your business? Contact me →
          </a>
          <a href="/projects"
            className="rounded-2xl border border-on-surface/20 px-6 py-3.5 font-semibold text-on-surface/70 transition hover:border-secondary hover:text-secondary">
            See my other projects
          </a>
        </div>
        <ol className="relative mt-8 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((label, i) => (
            <li key={label} className={`rounded-xl px-3 py-2 text-center text-xs font-bold transition ${
              i < stepIndex ? 'bg-secondary text-surface' : 'bg-on-surface/5 text-on-surface/45'}`}>
              {i < stepIndex ? '✓ ' : `${i + 1}. `}{label}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[320px_1fr_320px]">
        <section className="rounded-[1.75rem] border border-on-surface/10 bg-surface p-6 text-center shadow">
          <div className="font-mono text-xs uppercase tracking-[0.25em] text-on-surface/45">Incoming call</div>
          <div className="mt-2 text-5xl font-extrabold tabular-nums">11:04 <span className="text-2xl">PM</span></div>
          <p className="mt-1 text-sm text-on-surface/60">{BUSINESS.name}</p>
          <div className="relative mx-auto my-6 grid h-24 w-24 place-items-center rounded-full bg-secondary text-3xl font-extrabold text-surface shadow-lg">
            <span className="absolute inset-0 animate-ping rounded-full bg-secondary/30" />
            <span className="relative">RF</span>
          </div>
          <p className="min-h-6 font-semibold text-secondary">{status}</p>
          <button onClick={() => (stage === 'idle' || stage === 'done' ? void start() : listen())}
            className="mt-4 w-full rounded-2xl bg-secondary px-5 py-3.5 font-bold text-surface shadow transition hover:scale-[1.02]">
            {stage === 'idle' || stage === 'done' ? 'Talk to my agent' : 'Speak'}
          </button>
          {(stage !== 'idle') && (
            <button onClick={() => void start()}
              className="mt-2 w-full rounded-2xl border border-on-surface/15 px-5 py-2.5 text-sm font-semibold text-on-surface/65 transition hover:border-secondary hover:text-secondary">
              Restart demo
            </button>
          )}
          <div className="mt-4 flex gap-2">
            <input value={typed} onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendTyped(); }}
              placeholder="No mic? Type as the customer…"
              className="min-w-0 flex-1 rounded-xl border border-on-surface/15 bg-transparent px-3 py-2.5 outline-none focus:border-secondary" />
            <button onClick={sendTyped}
              className="rounded-xl bg-on-surface/10 px-4 py-2.5 font-bold transition hover:bg-secondary hover:text-surface">
              Send
            </button>
          </div>
          <p className="mt-3 text-xs text-on-surface/45">Try: “My water heater is leaking” — then ask the price.</p>
        </section>

        <section className="rounded-[1.75rem] border border-on-surface/10 bg-surface p-6 shadow">
          <h2 className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-on-surface/50">
            <span className="h-2 w-2 animate-pulse rounded-full bg-secondary" /> Live transcript
          </h2>
          <div ref={transcriptRef} className="flex max-h-[32rem] min-h-80 flex-col gap-3 overflow-y-auto pr-1">
            {lines.length === 0 && (
              <div className="rounded-2xl border border-dashed border-on-surface/20 p-8 text-center text-on-surface/50">
                Press <b>Talk to my agent</b> and speak as the customer — or type below the call card.
              </div>
            )}
            {lines.map((l, i) => (
              <div key={i} className={`max-w-[88%] rounded-2xl p-3.5 shadow-sm ${
                l.who === 'agent' ? 'self-start rounded-bl-md bg-secondary/15' : 'self-end rounded-br-md bg-on-surface/10'}`}>
                <div className="mb-1 font-mono text-[10px] uppercase tracking-widest text-on-surface/50">
                  {l.who === 'agent' ? 'Voice agent' : 'Customer'}
                </div>
                {l.text}
              </div>
            ))}
          </div>
        </section>

        <aside className="rounded-[1.75rem] border border-on-surface/10 bg-surface p-6 shadow">
          <h2 className="mb-2 font-mono text-xs uppercase tracking-widest text-on-surface/50">Owner dashboard</h2>
          {field('Customer', lead.name)}
          {field('Issue', lead.issue)}
          {field('Area', lead.area)}
          {field('Urgency', lead.urgency)}
          {field('Appointment', lead.slot)}
          {field('Confirmation', lead.confirm)}
          {handover && (
            <p className="mt-4 rounded-xl border border-secondary/30 bg-secondary/15 p-3 text-sm">
              <b>Human handover:</b> price asked — agent did not guess; owner must confirm.
            </p>
          )}
          <h2 className="mb-3 mt-6 font-mono text-xs uppercase tracking-widest text-on-surface/50">Tomorrow</h2>
          <div className="grid grid-cols-2 gap-2">
            {BUSINESS.slots.map((slot) => {
              const booked = lead.slot?.includes(slot);
              return (
                <button key={slot} disabled={stage !== 'slot' || booked}
                  onClick={() => void handleCustomer(slot)}
                  className={`rounded-2xl border p-3 text-center transition ${
                    booked ? 'border-secondary bg-secondary font-bold text-surface'
                      : stage === 'slot' ? 'border-secondary/50 hover:bg-secondary/15'
                        : 'border-on-surface/10 text-on-surface/60'}`}>
                  <div className="font-extrabold">{slot}</div>
                  <div className="text-xs">{booked ? `Booked · ${lead.name || ''}` : stage === 'slot' ? 'Tap to book' : 'Available'}</div>
                </button>
              );
            })}
          </div>
          {lead.slot && (
            <p className="mt-4 rounded-2xl border border-on-surface/10 bg-on-surface/[0.03] p-3.5 text-sm">
              <b>{BUSINESS.name}:</b> Hi {lead.name || 'there'}, your visit is booked for {lead.slot}. The technician will call before arriving.
            </p>
          )}
          <a href="/contact"
            className="mt-5 block rounded-2xl bg-secondary px-5 py-3.5 text-center font-bold text-surface shadow transition hover:scale-[1.02]">
            Get an agent like this →
          </a>
        </aside>
      </div>

      <p className="mt-6 text-center text-sm text-on-surface/50">
        Demo only — fictional business, no real call or booking. Agent brain and dashboard are my own code; the browser provides mic and voice.
      </p>
    </main>
  );
}
