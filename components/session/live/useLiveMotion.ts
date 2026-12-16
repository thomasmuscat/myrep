/**
 * Branche l'écran de séance sur les mesures brutes du boîtier (ou du simulateur).
 * Les mesures arrivent ~100 fois par seconde ; l'écran n'est redessiné que ~15 fois par seconde.
 */
import { useEffect, useState } from 'react';
import { DeviceManager } from '../../device/DeviceManager';
import { LiveMotion, type LiveFrame } from '../../device/liveMotion';

const FRAME_MS = 66;
export const LIVE_WINDOW_MS = 6000;
export const LIVE_POINTS = 90;

export function useLiveMotion(enabled: boolean) {
  const [motion] = useState(() => new LiveMotion());
  const [frame, setFrame] = useState<LiveFrame | null>(null);

  useEffect(() => {
    if (!enabled) return;
    motion.reset();
    let dirty = false;
    const off = DeviceManager.raw.onSamples((samples) => {
      motion.push(samples);
      dirty = true;
    });
    const timer = setInterval(() => {
      if (!dirty) return;
      dirty = false;
      setFrame(motion.frame(LIVE_WINDOW_MS, LIVE_POINTS, DeviceManager.raw.referenceRomM));
    }, FRAME_MS);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [enabled, motion]);

  return { motion, frame: enabled ? frame : null };
}
