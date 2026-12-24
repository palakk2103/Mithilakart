import { useEffect } from 'react';
import { Mic, X } from 'lucide-react';
import useVoiceSearch from '../hooks/useVoiceSearch';

// Keeps the cursor (and any open suggestion list) in the search box while a button is tapped.
const keepFocus = (e) => e.preventDefault();

const BUTTON = 'w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer active:scale-90 transition-transform disabled:opacity-40';

/**
 * The "x" (clear) and microphone buttons every search box carries. `value` is the box's text and
 * `onChange(text)` sets it; `onClear` / `onVoice` override that for boxes that must also do more.
 */
const SearchActions = ({ value, onChange, onClear, onVoice, onListeningChange, disabled = false, size = 16, className = '' }) => {
  const { isListening, toggle } = useVoiceSearch((text) => (onVoice || onChange)?.(text));

  useEffect(() => { onListeningChange?.(isListening); }, [isListening]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`flex items-center gap-0.5 ${className}`}>
      {value ? (
        <button type="button" aria-label="Clear search" title="Clear" data-testid="search-clear" disabled={disabled} onMouseDown={keepFocus}
          onClick={(e) => { e.stopPropagation(); if (onClear) onClear(); else onChange?.(''); }}
          className={`${BUTTON} text-slate-400 hover:text-slate-700 hover:bg-slate-100`}>
          <X size={size} />
        </button>
      ) : null}
      <button type="button" aria-label="Search by voice" aria-pressed={isListening} title="Search by voice" data-testid="search-voice" disabled={disabled} onMouseDown={keepFocus}
        onClick={(e) => { e.stopPropagation(); toggle(); }}
        className={`${BUTTON} ${isListening ? 'text-rose-500 bg-rose-50 animate-pulse' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
        <Mic size={size} />
      </button>
    </div>
  );
};

export default SearchActions;
