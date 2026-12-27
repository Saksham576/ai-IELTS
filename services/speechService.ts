export function createSpeaker(onFailure: () => void) {
  let sessionId = 0;
  let current: SpeechSynthesisUtterance | undefined;
  const supported = !!window.speechSynthesis && typeof SpeechSynthesisUtterance === 'function';

  function cancel() {
    sessionId++;
    if (current) {
      current.onend = current.onerror = null;
      current = undefined;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // The session is already invalid even if the speech engine stopped responding.
      }
    }
  }

  function speak(english: string, chinese: string) {
    cancel();
    if (!supported) return onFailure();
    const id = sessionId;
    function play(text: string, lang: string) {
      try {
        const part = new SpeechSynthesisUtterance(text);
        current = part;
        part.lang = lang;
        part.onerror = () => {
          if (sessionId !== id || part !== current) return;
          cancel();
          onFailure();
        };
        part.onend = () => {
          if (sessionId !== id || part !== current) return;
          current = undefined;
          if (lang === 'en-US') play(chinese, 'zh-CN');
        };
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        window.speechSynthesis.speak(part);
      } catch {
        cancel();
        onFailure();
      }
    }
    play(english, 'en-US');
  }
  return { supported, cancel, speak };
}
