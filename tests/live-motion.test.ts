import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LiveMotion } from '../components/device/liveMotion';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';
import { REP_FLAGS, type RepEvent } from '../components/device/protocol';
import { liveStats } from '../components/session/live/liveStats';

const rep = (amplitudeM: number, concentricS: number): SegmentSpec =>
  ({ kind: 'rep', amplitudeM, eccentricS: 1.3, concentricS, bottomPauseS: 0.2, topPauseS: 0.4 }) as SegmentSpec;

test('mouvement en direct : profondeur et phases suivent la charge', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { samples } = generateSignal([{ kind: 'rest', durationS: 2 }, rep(0.45, 0.7), rep(0.45, 0.9), rep(0.22, 0.6), { kind: 'rest', durationS: 1 }], { seed });
    const motion = new LiveMotion();
    const deepest: number[] = [];
    let cur = 0;
    const phases = new Set<string>();
    for (let i = 0; i < samples.length; i += 10) {
      motion.push(samples.slice(i, i + 10));
      const f = motion.frame(6000, 90, 0.45);
      if (!f) continue;
      phases.add(f.phase);
      assert.equal(f.depth.length, 90);
      cur = Math.max(cur, f.depthNow);
      if (f.phase === 'up') continue;
      if (f.phase === 'top' && cur > 0.25) {
        deepest.push(cur);
        cur = 0;
      }
    }
    for (const p of ['down', 'up', 'top']) assert.ok(phases.has(p), `graine ${seed} : phase ${p} jamais vue`);
    // La toute première rep part du repos : le filtre la montre un peu plus courte (~65 %).
    assert.ok(deepest[0] > 0.5, `graine ${seed} : première rep ${deepest.map((d) => d.toFixed(2))}`);
    const full = deepest.slice(1).filter((d) => d > 0.8);
    const half = deepest.filter((d) => d > 0.25 && d < 0.75);
    assert.ok(full.length >= 1, `graine ${seed} : ${deepest.map((d) => d.toFixed(2))}`);
    assert.ok(half.length >= 1, `graine ${seed} : demi-rep non visible ${deepest.map((d) => d.toFixed(2))}`);
  }
});

test('profil de vitesse de la montée : pic réaliste', () => {
  const { samples } = generateSignal([{ kind: 'rest', durationS: 2 }, rep(0.45, 0.9), { kind: 'rest', durationS: 1 }], { seed: 5 });
  const motion = new LiveMotion();
  for (let i = 0; i < samples.length; i += 10) motion.push(samples.slice(i, i + 10));
  const end = samples[samples.length - 1].t - 1000 - 400;
  const trace = motion.velocityTrace(end, 900);
  assert.ok(trace.length >= 30, `${trace.length} points`);
  const peak = Math.max(...trace);
  assert.ok(peak > 0.5 && peak < 1.0, `pic ${peak}`); // vitesse moyenne 0,5 m/s → pic ≈ 0,78
});

test('chiffres en direct : perte de vitesse, demi-rep et conseil', () => {
  const ev = (v: number, partial = false): RepEvent => ({ index: 0, deviceTimeMs: 0, concentricMs: 800, eccentricMs: 1200, pauseMs: 0, meanVelocity: v, peakVelocity: v * 1.5, romPercent: partial ? 50 : 100, flags: partial ? REP_FLAGS.partial : 0 });
  assert.equal(liveStats([]).tipTone, 'idle');
  assert.equal(liveStats([ev(0.6), ev(0.58)]).tipTone, 'good');
  const tired = liveStats([ev(0.6), ev(0.55), ev(0.46)]);
  assert.equal(tired.lossPercent, 23);
  assert.equal(tired.tipTone, 'tired');
  assert.equal(liveStats([ev(0.6), ev(0.4)]).tipTone, 'heavy');
  assert.equal(liveStats([ev(0.6), ev(0.6, true)]).tipTone, 'partial');
});
