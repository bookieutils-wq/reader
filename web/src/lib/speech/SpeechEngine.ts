export interface SpeakOptions {
  text: string;
  lang: string;
  rate: number;
  onBoundary?: (charIndex: number) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SpeechEngine {
  speak(options: SpeakOptions): void;
  pause(): void;
  resume(): void;
  cancel(): void;
  getIsSpeaking(): boolean;
}
