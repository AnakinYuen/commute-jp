import type { PlaybackSpeed } from '../types';

export interface VoiceStatus {
  supported: boolean;
  hasJapaneseVoice: boolean;
  voiceName: string | null;
}

export function getVoiceStatus(): VoiceStatus {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, hasJapaneseVoice: false, voiceName: null };
  }
  const voices = window.speechSynthesis.getVoices();
  const jpVoice = findJapaneseVoice(voices);
  return {
    supported: true,
    hasJapaneseVoice: Boolean(jpVoice),
    voiceName: jpVoice ? jpVoice.name : null,
  };
}

function findJapaneseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  // Prefer local/offline Japanese voices first for reliable MTR tunnel playback
  const jpVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (jpVoices.length === 0) return null;

  const localExact = jpVoices.find(
    (v) => v.localService && v.lang.toLowerCase().replace('_', '-') === 'ja-jp',
  );
  if (localExact) return localExact;

  const exact = jpVoices.find((v) => v.lang.toLowerCase().replace('_', '-') === 'ja-jp');
  return exact ?? jpVoices[0];
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors on restricted mobile webviews
  }
}

export function speakJapanese(
  text: string,
  rate: PlaybackSpeed = 1.0,
): Promise<{ spoken: boolean; reason?: 'unsupported' | 'no_voice' | 'error' }> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve({ spoken: false, reason: 'unsupported' });
      return;
    }

    stopSpeaking();

    const cleanText = text.replace(/（　）/g, '、').replace(/\s+/g, '');
    if (!cleanText) {
      resolve({ spoken: false, reason: 'error' });
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const jpVoice = findJapaneseVoice(voices);

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'ja-JP';
    utterance.rate = rate;
    utterance.pitch = 1.0;
    if (jpVoice) {
      utterance.voice = jpVoice;
    }

    let settled = false;
    const done = (result: { spoken: boolean; reason?: 'unsupported' | 'no_voice' | 'error' }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(result);
    };

    // Guard against iOS Safari sometimes skipping onend when switching focus
    const timeoutMs = Math.max(4000, cleanText.length * 420 / rate);
    const timeoutId = window.setTimeout(() => {
      done({ spoken: Boolean(jpVoice), reason: jpVoice ? undefined : 'no_voice' });
    }, timeoutMs);

    utterance.onend = () => {
      done({ spoken: true });
    };

    utterance.onerror = () => {
      done({ spoken: false, reason: jpVoice ? 'error' : 'no_voice' });
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      done({ spoken: false, reason: 'error' });
    }
  });
}

export function subscribeVoicesChanged(callback: () => void): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  window.speechSynthesis.addEventListener?.('voiceschanged', callback);
  return () => {
    window.speechSynthesis.removeEventListener?.('voiceschanged', callback);
  };
}
