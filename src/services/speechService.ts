/**
 * Web Speech API Voice-to-Text Transcription Service
 */

// Define SpeechRecognition interface for TypeScript
interface IWindow extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as IWindow;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export interface SpeechCallbacks {
  onTranscript: (finalText: string, interimText: string) => void;
  onStateChange?: (isListening: boolean) => void;
  onError?: (errorMessage: string) => void;
}

class SpeechTranscriptionManager {
  private recognition: any = null;
  private isListening: boolean = false;
  private shouldStayListening: boolean = false;
  private finalTranscriptAccumulated: string = '';
  private callbacks: SpeechCallbacks | null = null;

  public isSupported(): boolean {
    return isSpeechRecognitionSupported();
  }

  public getIsListening(): boolean {
    return this.isListening;
  }

  public start(callbacks: SpeechCallbacks, initialText: string = ''): boolean {
    if (!this.isSupported()) {
      callbacks.onError?.('Speech recognition is not supported in this browser. Please try Chrome, Edge, or Safari.');
      return false;
    }

    // If already running, clean up first
    this.stop();

    const win = window as IWindow;
    const SpeechRecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;

    try {
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
      this.recognition.lang = navigator.language || 'en-US';

      this.callbacks = callbacks;
      this.finalTranscriptAccumulated = initialText;
      this.shouldStayListening = true;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.callbacks?.onStateChange?.(true);
      };

      this.recognition.onresult = (event: any) => {
        let currentInterim = '';
        let newlyFinal = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];
          const transcriptPiece = result[0].transcript;

          if (result.isFinal) {
            newlyFinal += transcriptPiece;
          } else {
            currentInterim += transcriptPiece;
          }
        }

        if (newlyFinal) {
          // Add spacing if needed
          const separator = this.finalTranscriptAccumulated.length > 0 && !this.finalTranscriptAccumulated.endsWith(' ') && !this.finalTranscriptAccumulated.endsWith('\n') ? ' ' : '';
          this.finalTranscriptAccumulated += separator + newlyFinal.trim();
        }

        this.callbacks?.onTranscript(this.finalTranscriptAccumulated, currentInterim);
      };

      this.recognition.onerror = (event: any) => {
        console.warn('[SpeechRecognition] error:', event.error);
        if (event.error === 'no-speech') {
          // Benign error, keep listening
          return;
        }

        let userMessage = 'Microphone speech recognition error.';
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          userMessage = 'Microphone permission was denied. Please allow microphone access in your browser settings to dictate.';
          this.shouldStayListening = false;
        } else if (event.error === 'audio-capture') {
          userMessage = 'No microphone device was detected.';
          this.shouldStayListening = false;
        } else if (event.error === 'network') {
          userMessage = 'Speech recognition network error occurred.';
        }

        this.callbacks?.onError?.(userMessage);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        // If user didn't explicitly stop and browser dropped connection due to pause, auto-restart
        if (this.shouldStayListening) {
          try {
            this.recognition?.start();
            return;
          } catch (e) {
            // If restart fails, end cleanly
          }
        }
        this.callbacks?.onStateChange?.(false);
      };

      this.recognition.start();
      return true;
    } catch (err: any) {
      console.error('Failed to initialize SpeechRecognition:', err);
      this.isListening = false;
      this.callbacks?.onStateChange?.(false);
      callbacks.onError?.('Could not start voice recording: ' + (err?.message || 'Unknown error'));
      return false;
    }
  }

  public stop(): void {
    this.shouldStayListening = false;
    if (this.recognition) {
      try {
        if (typeof this.recognition.abort === 'function') {
          this.recognition.abort();
        } else {
          this.recognition.stop();
        }
      } catch (e) {
        // Ignore errors during stop
      }
      this.recognition = null;
    }
    this.finalTranscriptAccumulated = '';
    this.isListening = false;
    this.callbacks?.onStateChange?.(false);
    this.callbacks = null;
  }
}

export const speechService = new SpeechTranscriptionManager();
