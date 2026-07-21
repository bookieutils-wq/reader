import type { SpeakOptions, SpeechEngine } from './SpeechEngine';

const MIN_RATE = 0.1;
const MAX_RATE = 10;

export class WebSpeechEngine implements SpeechEngine {
  speak(options: SpeakOptions): void {
    const utterance = new SpeechSynthesisUtterance(options.text);
    utterance.lang = options.lang;
    utterance.rate = Math.min(MAX_RATE, Math.max(MIN_RATE, options.rate));
    utterance.voice = this.selectVoice(options.lang);

    utterance.onboundary = (event) => {
      if (event.name === 'word') {
        options.onBoundary?.(event.charIndex);
      }
    };
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = (event) => options.onError?.(event.error);

    window.speechSynthesis.speak(utterance);
  }

  pause(): void {
    window.speechSynthesis.pause();
  }

  resume(): void {
    window.speechSynthesis.resume();
  }

  cancel(): void {
    window.speechSynthesis.cancel();
  }

  getIsSpeaking(): boolean {
    return window.speechSynthesis.speaking;
  }

  private selectVoice(lang: string): SpeechSynthesisVoice | null {
    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.split('-')[0]?.toLowerCase() ?? '';

    return (
      voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ??
      voices.find((voice) => voice.default) ??
      null
    );
  }
}
