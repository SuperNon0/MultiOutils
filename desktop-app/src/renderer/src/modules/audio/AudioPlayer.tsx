import { useEffect } from 'react';
import type { EngineMessage } from '../../../../common/audio';

type Sinkable = HTMLAudioElement & { setSinkId?(id: string): Promise<void> };

/** Identifiant Chromium d'un périphérique d'après son nom Windows (null : périphérique par défaut). */
async function deviceId(kind: MediaDeviceKind, label: string | null): Promise<string | null> {
  if (!label) return null;
  const devices = await navigator.mediaDevices.enumerateDevices();
  const wanted = label.toLowerCase();
  const found = devices.find((item) => item.kind === kind && item.label.toLowerCase() === wanted)
    ?? devices.find((item) => item.kind === kind && item.label.toLowerCase().includes(wanted));
  if (!found) throw new Error('audio-device');
  return found.deviceId;
}

async function output(element: Sinkable, label: string | null): Promise<void> {
  const id = await deviceId('audiooutput', label);
  if (id && element.setSinkId) await element.setSinkId(id);
}

function release(element: HTMLAudioElement): void {
  element.pause();
  element.srcObject = null;
  element.removeAttribute('src');
  element.load();
}

/**
 * Fenêtre cachée #/audio-player : joue les sons (sur la sortie de la banque, et
 * aussi dans le micro virtuel en mode appel) et recopie la voix du micro dans
 * le micro virtuel. Windows mélange tout ce qui est envoyé sur « CABLE Input ».
 */
export function AudioPlayer(): null {
  useEffect(() => {
    const clips = new Map<number, HTMLAudioElement[]>();
    let voice: { element: HTMLAudioElement; stream: MediaStream } | null = null;
    let callVersion = 0;

    const stopClips = (): void => {
      for (const elements of clips.values()) elements.forEach(release);
      clips.clear();
    };

    const stopVoice = (): void => {
      if (!voice) return;
      voice.stream.getTracks().forEach((track) => track.stop());
      release(voice.element);
      voice = null;
    };

    const play = async (message: Extract<EngineMessage, { type: 'play' }>): Promise<void> => {
      if (!message.overlap) stopClips();
      const url = 'mo-media://audio/' + encodeURIComponent(message.clip);
      const targets = [message.sink, ...(message.call ? [message.call] : [])];
      const elements = targets.map(() => new Audio(url) as Sinkable);
      clips.set(message.request, elements);
      let done = false;
      const finish = (failed: boolean): void => {
        if (done) return;
        done = true;
        clips.get(message.request)?.forEach(release);
        clips.delete(message.request);
        window.api.audio.player.finished(message.request, failed);
      };
      try {
        await Promise.all(elements.map((element, index) => output(element, targets[index])));
        if (!clips.has(message.request)) return; // arrêté pendant la préparation
        elements.forEach((element) => { element.volume = message.volume / 100; });
        elements[0].addEventListener('ended', () => finish(false), { once: true });
        elements[0].addEventListener('error', () => finish(true), { once: true });
        await Promise.all(elements.map((element) => element.play()));
      } catch {
        finish(true);
      }
    };

    const call = async (message: Extract<EngineMessage, { type: 'call' }>): Promise<void> => {
      const version = ++callVersion;
      stopVoice();
      if (!message.cable) return;
      try {
        const mic = await deviceId('audioinput', message.mic);
        // Voix naturelle : sans traitement de Chromium (Discord applique le sien).
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: mic ? { exact: mic } : undefined,
            echoCancellation: false, noiseSuppression: false, autoGainControl: false
          }
        });
        if (version !== callVersion) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const element = new Audio() as Sinkable;
        element.srcObject = stream;
        await output(element, message.cable);
        await element.play();
        voice = { element, stream };
        window.api.audio.player.callStatus(true);
        // Micro débranché ou changé : on signale la coupure et on réessaie.
        stream.getAudioTracks()[0]?.addEventListener('ended', () => {
          if (version !== callVersion) return;
          window.api.audio.player.callStatus(false);
          window.setTimeout(() => { if (version === callVersion) void call(message); }, 2000);
        }, { once: true });
      } catch {
        if (version === callVersion) window.api.audio.player.callStatus(false);
      }
    };

    const unsubscribe = window.api.audio.player.onMessage((message) => {
      if (message.type === 'play') void play(message);
      else if (message.type === 'stop') stopClips();
      else void call(message);
    });
    window.api.audio.player.ready();
    return () => { unsubscribe(); stopClips(); stopVoice(); };
  }, []);
  return null;
}
