import { useEffect } from 'react';
import { getReverbEcho } from '@/services/reverbClient';

export function useReverbChannel(
  channelName: string | null,
  eventName: string | string[],
  onMessage: (payload: unknown) => void,
) {
  const key = Array.isArray(eventName) ? eventName.join(',') : eventName;

  useEffect(() => {
    if (!channelName) return;
    let active = true;
    const events = Array.isArray(eventName) ? eventName : [eventName];

    getReverbEcho().then((echo) => {
      if (!active || !echo) return;
      const ch = echo.private(channelName);
      for (const evt of events) {
        ch.listen(`.${evt}`, onMessage);
      }
    });

    return () => {
      active = false;
      getReverbEcho().then((echo) => {
        if (echo) {
          echo.leave(channelName);
        }
      });
    };
  }, [channelName, key, onMessage]);
}
