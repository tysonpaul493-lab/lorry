import { useEffect } from 'react';
import { getDriverReverbEcho } from '@/services/reverbClient';

export function useDriverReverb(
  channelName: string | null,
  events: string[],
  onEvent: () => void,
) {
  useEffect(() => {
    if (!channelName) return;
    let active = true;

    getDriverReverbEcho().then((echo) => {
      if (!active || !echo) return;
      const ch = echo.private(channelName);
      for (const evt of events) {
        ch.listen(`.${evt}`, onEvent);
      }
    });

    return () => {
      active = false;
      getDriverReverbEcho().then((echo) => {
        if (echo) {
          echo.leave(channelName);
        }
      });
    };
  }, [channelName, events.join(','), onEvent]);
}
