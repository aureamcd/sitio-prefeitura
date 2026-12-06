'use client';

/**
 * Returns today's date in YYYY-MM-DD format, computed once on mount.
 * Use this instead of hardcoded date strings for `lastUpdate` props,
 * so that the portal always shows the current date as "última atualização".
 */
import { useState, useEffect } from 'react';

export function useTodayDate(): string {
  const [date, setDate] = useState('');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDate(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date())
    );
  }, []);

  return date;
}


