import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addSamples, createRecording, scoreRecording, type LabRecording } from '../components/device/labRecording';
import { generateSignal, type SegmentSpec } from '../components/device/rawSignal';

const rep = (amplitudeM: number, concentricS: number): SegmentSpec => ({ kind: 'rep', amplitudeM, eccentricS: 1.5, concentricS });

test('un enregistrement annoté est rejoué et noté (exemple synthétique)', () => {
  const { samples, truth } = generateSignal(
    [{ kind: 'rest', durationS: 1 }, rep(0.45, 0.7), rep(0.45, 0.8), { kind: 'rerack', durationS: 1.5 }, rep(0.45, 0.9), rep(0.2, 0.5)],
    { seed: 11 },
  );
  const recording = createRecording('Squat', 'test');
  addSamples(recording, samples);
  recording.labels = truth.map((t) => ({ t: t.endMs, kind: t.partial ? 'partial' : 'rep' }));
  recording.labels.push({ t: 6000, kind: 'parasite' });
  const score = scoreRecording(JSON.parse(JSON.stringify(recording)) as LabRecording);
  assert.equal(score.expectedReps, 4);
  assert.equal(score.expectedPartials, 1);
  assert.equal(score.errors, 0, `algorithme : ${score.detectedReps} reps dont ${score.detectedPartials} demi-reps`);
});

// Tes vrais enregistrements (dossier tests/recordings) : l'algorithme doit retrouver tes annotations.
const dir = join(import.meta.dirname, 'recordings');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
for (const file of files) {
  test(`enregistrement réel : ${file}`, () => {
    const recording = JSON.parse(readFileSync(join(dir, file), 'utf8')) as LabRecording;
    const score = scoreRecording(recording);
    assert.equal(
      score.errors,
      0,
      `${recording.exercise} — toi : ${score.expectedReps} reps (${score.expectedPartials} demi), algorithme : ${score.detectedReps} reps (${score.detectedPartials} demi)`,
    );
  });
}
