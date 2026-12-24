import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const TOAST = { id: 'voice-search' };
const ERRORS = {
  'not-allowed': 'Please allow microphone access to search by voice.',
  'service-not-allowed': 'Please allow microphone access to search by voice.',
  'audio-capture': 'No microphone was found.',
  'no-speech': 'We could not hear anything. Please try again.',
  network: 'Voice search needs an internet connection.',
};

/** Speech-to-text for search boxes. `toggle` starts listening (or stops it); `onText` gets what was said. */
const useVoiceSearch = (onText) => {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const onTextRef = useRef(onText);

  useEffect(() => { onTextRef.current = onText; });
  useEffect(() => () => recognitionRef.current?.abort?.(), []);

  const toggle = useCallback(() => {
    if (recognitionRef.current) { recognitionRef.current.stop(); return; }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      toast.error('Voice search is not supported here. Please use Chrome or Safari.', TOAST);
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      // Some browsers end a spoken phrase with a full stop, which would match no product.
      const text = String(event.results?.[0]?.[0]?.transcript || '').trim().replace(/[.।]+$/, '');
      if (text) onTextRef.current?.(text);
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') toast.error(ERRORS[event.error] || 'Voice search did not work. Please try again.', TOAST);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };
    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      toast.error('Voice search did not work. Please try again.', TOAST);
    }
  }, []);

  return { isListening, toggle };
};

export default useVoiceSearch;
