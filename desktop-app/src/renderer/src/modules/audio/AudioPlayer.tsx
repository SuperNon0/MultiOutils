import { useEffect } from 'react';

export function AudioPlayer(): null {
  useEffect(() => {
    let audio: HTMLAudioElement | null = null;
    const stop = (): void => {
      if (!audio) return;
      const previous = audio;
      audio = null;
      previous.pause();
      previous.removeAttribute('src');
      previous.load();
    };
    const unsubscribe = window.api.audio.player.onPlayback((play) => {
      stop();
      if (!play) return;
      const source = new Audio('mo-media://audio/' + encodeURIComponent(play.clip));
      audio = source;
      source.volume = play.volume / 100;
      const finish = (failed: boolean): void => {
        if (audio !== source) return;
        stop();
        window.api.audio.player.finished(play.request, failed);
      };
      source.addEventListener('ended', () => finish(false), { once: true });
      source.addEventListener('error', () => finish(true), { once: true });
      void source.play().catch(() => finish(true));
    });
    window.api.audio.player.ready();
    return () => { unsubscribe(); stop(); };
  }, []);
  return null;
}
