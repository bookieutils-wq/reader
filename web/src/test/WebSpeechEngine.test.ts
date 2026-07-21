import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSpeechEngine } from '../lib/speech/WebSpeechEngine';

class MockSpeechSynthesisUtterance {
  text: string;
  lang = '';
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  onboundary: ((event: SpeechSynthesisEvent) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

const voice = (lang: string, isDefault = false): SpeechSynthesisVoice =>
  ({
    default: isDefault,
    lang,
    localService: true,
    name: `${lang} voice`,
    voiceURI: `${lang}-voice`,
  }) as SpeechSynthesisVoice;

const voices = [
  voice('fr-FR'),
  voice('en-US'),
  voice('ta-IN'),
  voice('de-DE', true),
];

const speechSynthesis = {
  cancel: vi.fn(),
  getVoices: vi.fn(() => voices),
  pause: vi.fn(),
  paused: false,
  pending: false,
  resume: vi.fn(),
  speak: vi.fn(),
  speaking: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  speechSynthesis.getVoices.mockReturnValue(voices);
  speechSynthesis.speaking = false;
  vi.stubGlobal('SpeechSynthesisUtterance', MockSpeechSynthesisUtterance);
  vi.stubGlobal('speechSynthesis', speechSynthesis);
});

describe('WebSpeechEngine', () => {
  it('speaks text with the requested language, rate, and matching language-prefix voice', () => {
    const engine = new WebSpeechEngine();

    engine.speak({ text: 'Hello world', lang: 'en-GB', rate: 1.25 });

    expect(speechSynthesis.speak).toHaveBeenCalledOnce();
    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    expect(utterance.text).toBe('Hello world');
    expect(utterance.lang).toBe('en-GB');
    expect(utterance.rate).toBe(1.25);
    expect(utterance.voice).toBe(voices[1]);
  });

  it('matches Tamil voices case-insensitively by language prefix', () => {
    const engine = new WebSpeechEngine();

    engine.speak({ text: '???????', lang: 'TA', rate: 1 });

    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    expect(utterance.voice).toBe(voices[2]);
  });

  it('uses the default voice when no language-prefix voice matches', () => {
    const engine = new WebSpeechEngine();

    engine.speak({ text: 'Ciao', lang: 'it-IT', rate: 1 });

    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    expect(utterance.voice).toBe(voices[3]);
  });

  it.each([
    [-1, 0.1],
    [0.5, 0.5],
    [15, 10],
  ])('clamps rate %s to %s', (rate, expected) => {
    const engine = new WebSpeechEngine();

    engine.speak({ text: 'Rate', lang: 'en', rate });

    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    expect(utterance.rate).toBe(expected);
  });

  it('forwards only word boundary character indexes', () => {
    const onBoundary = vi.fn();
    const engine = new WebSpeechEngine();
    engine.speak({ text: 'Hello world', lang: 'en', rate: 1, onBoundary });
    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;

    utterance.onboundary?.({ name: 'sentence', charIndex: 0 } as SpeechSynthesisEvent);
    utterance.onboundary?.({ name: 'word', charIndex: 6 } as SpeechSynthesisEvent);

    expect(onBoundary).toHaveBeenCalledOnce();
    expect(onBoundary).toHaveBeenCalledWith(6);
  });

  it('forwards end and error callbacks', () => {
    const onEnd = vi.fn();
    const onError = vi.fn();
    const engine = new WebSpeechEngine();
    engine.speak({ text: 'Hello', lang: 'en', rate: 1, onEnd, onError });
    const utterance = speechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;

    utterance.onend?.();
    utterance.onerror?.({ error: 'network' } as SpeechSynthesisErrorEvent);

    expect(onEnd).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledWith('network');
  });

  it('delegates pause, resume, and cancel and reports speaking state', () => {
    const engine = new WebSpeechEngine();

    engine.pause();
    engine.resume();
    engine.cancel();
    speechSynthesis.speaking = true;

    expect(speechSynthesis.pause).toHaveBeenCalledOnce();
    expect(speechSynthesis.resume).toHaveBeenCalledOnce();
    expect(speechSynthesis.cancel).toHaveBeenCalledOnce();
    expect(engine.getIsSpeaking()).toBe(true);
  });
});
