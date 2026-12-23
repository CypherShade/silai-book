// useDebounce: a value that follows another one after a pause [B]
//
//   const [query, setQuery] = useState('');
//   const search = useDebounce(query.trim(), 300);   // changes 300 ms after the last keystroke
//   useEffect(() => { ...search... }, [search]);
//
// Used by the customer search box and the customer picker on the New order
// form, so typing "Ahmed" runs one search instead of five.

import { useEffect, useState } from 'react';

export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    // Every change restarts the timer; the cleanup cancels the previous one.
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
