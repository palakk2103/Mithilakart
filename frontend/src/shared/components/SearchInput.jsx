import React, { useState, useRef, useLayoutEffect } from 'react';
import { Search } from 'lucide-react';
import SearchActions from './SearchActions';

const SearchInput = React.forwardRef(({
  value,
  onChange,
  placeholder = 'Search...',
  onFocus,
  onBlur,
  disabled = false,
  className = '',
  rightElement, // extra controls (e.g. camera) shown before clear and voice
  onClear,      // optional: replaces the default "set text to empty"
  onVoice,      // optional: receives the spoken text instead of just typing it
  style,
  ...props
}, ref) => {
  const rightElementRef = useRef(null);
  const [rightPadding, setRightPadding] = useState(48);
  const [isListening, setIsListening] = useState(false);
  // Boxes read e.target.value, so clear and voice hand them the same shape as typing.
  const setText = (text) => onChange?.({ target: { value: text } });

  useLayoutEffect(() => {
    const el = rightElementRef.current;
    if (!el) return undefined;
    const updatePadding = () => setRightPadding(el.offsetWidth + 20);
    updatePadding();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(updatePadding);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isRoundedFull = className.includes('rounded-full');

  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search
        size={18}
        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none flex-shrink-0"
      />
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={isListening ? 'Listening...' : placeholder}
        onFocus={onFocus}
        onBlur={onBlur}
        disabled={disabled}
        style={{
          paddingRight: `${rightPadding}px`,
          ...style,
        }}
        className={`w-full h-[46px] md:h-[52px] pl-11 text-sm font-semibold bg-slate-50 border border-slate-200 ${
          isRoundedFull ? 'rounded-full' : 'rounded-xl'
        } outline-none transition-all duration-200 text-slate-800 placeholder:text-slate-400 hover:bg-slate-100/70 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50 disabled:bg-slate-100 disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:appearance-none`}
        {...props}
      />
      <div
        ref={rightElementRef}
        className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 flex-shrink-0 pointer-events-auto"
      >
        {rightElement}
        <SearchActions value={value} onChange={setText} onClear={onClear} onVoice={onVoice} onListeningChange={setIsListening} disabled={disabled} />
      </div>
    </div>
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;

