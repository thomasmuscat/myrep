/**
 * Étalonnage d'un exercice, sans toucher au téléphone pendant les reps :
 * 1. tu choisis l'exercice et le nombre de reps (5 par défaut), boîtier fixé sur la charge ;
 * 2. « Commencer » : reste immobile 2 s (le boîtier apprend la gravité au repos) ;
 * 3. vibration + « C'est parti » : tu fais tes N reps ;
 * 4. tu reposes la charge : l'app s'arrête toute seule après quelques secondes d'immobilité
 *    (ou bouton « Terminer ») ;
 * 5. l'app retrouve tes N reps dans les mesures, règle le comptage de cet exercice, et tu
 *    enregistres l'étalonnage (plusieurs étalonnages se combinent).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CheckCircle2, Download, RotateCcw, Target } from 'lucide-react-native';
import { colors, fonts } from '../../constants/theme';
import { DeviceManager, useDevice } from '../device/DeviceManager';
import type { AccelSample, MovementVerdict } from '../device/repDetector';
import { addSamples, createRecording, type LabRecording } from '../device/labRecording';
import { calibrate, type CalibrationResult } from '../device/calibration';
import { exportRecording } from './exportRecording';

const QUICK = ['Squat', 'Développé couché', 'Soulevé de terre', 'Pompes', 'Curl', 'Tirage vertical'];
/** Immobile = l'accélération totale ne s'écarte pas de plus de ça de sa moyenne (g). */
const STILL_G = 0.04;
const STILL_BEFORE_MS = 2000;
/** Arrêt automatique : immobile depuis ce temps après la dernière rep. */
const AUTO_STOP_MS = 3500;
const AUTO_STOP_FALLBACK_MS = 6000;

type Phase = 'setup' | 'still' | 'reps' | 'result';

export default function CalibrationFlow() {
  const device = useDevice();
  const [exercise, setExercise] = useState('Squat');
  const [target, setTarget] = useState(5);
  const [phase, setPhase] = useState<Phase>('setup');
  const [stillMs, setStillMs] = useState(0);
  const [seen, setSeen] = useState(0);
  const [result, setResult] = useState<CalibrationResult | null>(null);
  const [saved, setSaved] = useState(false);
  const recording = useRef<LabRecording | null>(null);
  const phaseRef = useRef<Phase>('setup');
  const gWindow = useRef<number[]>([]);
  const stillSince = useRef<number | null>(null);
  const moved = useRef(false);
  const seenRef = useRef(0);

  const name = exercise.trim() || 'Exercice';
  // `saved` : recompter après un enregistrement.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const history = useMemo(() => DeviceManager.calibrationsFor(name).length, [name, saved]);
  useEffect(() => () => void DeviceManager.endSet(), []);

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const finish = async () => {
    if (phaseRef.current !== 'reps' && phaseRef.current !== 'still') return;
    setPhaseBoth('result');
    await DeviceManager.endSet();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const rec = recording.current;
    if (!rec) return;
    rec.expectedReps = target;
    rec.kind = 'calibration';
    const samples: AccelSample[] = rec.samples.map(([t, x, y, z]) => ({ t, x, y, z }));
    setResult(calibrate(samples, target, name));
  };

  // Mesures brutes : immobilité au départ, arrêt automatique à la fin.
  useEffect(() => {
    if (phase !== 'still' && phase !== 'reps') return;
    const off = DeviceManager.raw.onSamples((samples) => {
      if (!recording.current || !samples.length) return;
      addSamples(recording.current, samples);
      for (const s of samples) {
        const g = Math.hypot(s.x, s.y, s.z);
        const w = gWindow.current;
        w.push(g);
        if (w.length > 50) w.shift();
        const mean = w.reduce((a, b) => a + b, 0) / w.length;
        const calm = w.length >= 20 && Math.max(...w.map((x) => Math.abs(x - mean))) < STILL_G;
        if (calm) stillSince.current ??= s.t;
        else {
          stillSince.current = null;
          if (phaseRef.current === 'reps') moved.current = true;
        }
        const still = stillSince.current === null ? 0 : s.t - stillSince.current;
        if (phaseRef.current === 'still') {
          setStillMs(Math.min(STILL_BEFORE_MS, still));
          if (still >= STILL_BEFORE_MS) {
            setPhaseBoth('reps');
            stillSince.current = null;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          }
        } else if (phaseRef.current === 'reps' && moved.current) {
          if ((seenRef.current >= target && still >= AUTO_STOP_MS) || still >= AUTO_STOP_FALLBACK_MS) {
            finish();
            return;
          }
        }
      }
    });
    const offVerdict = DeviceManager.raw.onVerdict((v: MovementVerdict) => {
      recording.current?.detected.push(v);
      if (phaseRef.current === 'reps' && v.kind !== 'ignored') {
        seenRef.current += 1;
        setSeen(seenRef.current);
      }
    });
    return () => {
      off();
      offVerdict();
    };
  // finish/target lus au moment de l'appel ; on ne réabonne qu'au changement de phase.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = async () => {
    recording.current = createRecording(name, device.device?.name ?? 'inconnu');
    recording.current.notes = `Étalonnage : ${target} reps`;
    gWindow.current = [];
    stillSince.current = null;
    moved.current = false;
    seenRef.current = 0;
    setSeen(0);
    setStillMs(0);
    setResult(null);
    setSaved(false);
    setPhaseBoth('still');
    await DeviceManager.startSet({ exerciseName: name, targetReps: target, loadKg: 0 });
  };

  const reset = async () => {
    await DeviceManager.endSet();
    setPhaseBoth('setup');
  };

  const save = () => {
    if (!result?.ok) return;
    DeviceManager.saveCalibration(result);
    setSaved(true);
  };

  if (phase === 'still' || phase === 'reps') {
    const ready = phase === 'reps';
    return (
      <View style={[styles.live, ready && styles.liveGo]}>
        <Text style={styles.liveExercise}>{name}</Text>
        {ready ? (
          <>
            <Text style={styles.liveTitle}>C’est parti : {target} reps</Text>
            <Text style={styles.liveCount} accessibilityLiveRegion="polite">{seen}</Text>
            <Text style={styles.liveSub}>mouvements vus par le comptage actuel</Text>
            <Text style={styles.liveHint}>Pose la charge à la fin : j’arrête tout seul après quelques secondes sans bouger.</Text>
          </>
        ) : (
          <>
            <Text style={styles.liveTitle}>Ne bouge pas…</Text>
            <View style={styles.progress}><View style={[styles.progressFill, { width: `${(stillMs / STILL_BEFORE_MS) * 100}%` }]} /></View>
            <Text style={styles.liveHint}>Boîtier fixé sur la charge, position de départ. Le téléphone vibrera pour te dire de commencer.</Text>
          </>
        )}
        <TouchableOpacity style={styles.finish} onPress={ready ? finish : reset} accessibilityRole="button">
          <Text style={styles.finishText}>{ready ? 'Terminer' : 'Annuler'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (phase === 'result' && result) {
    const tone = result.ok ? (result.quality === 'bonne' ? colors.primary : colors.warning) : colors.danger;
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          {result.ok ? <CheckCircle2 size={22} color={tone} /> : <Target size={22} color={tone} />}
          <Text style={styles.resultTitle}>
            {result.ok ? `Étalonnage ${result.quality === 'bonne' ? 'réussi' : 'utilisable'}` : 'Étalonnage à refaire'}
          </Text>
        </View>
        <Text style={styles.text}>{result.message}</Text>
        {result.ok && (
          <View style={styles.stats}>
            <Stat value={`${result.foundReps}/${result.expectedReps}`} label="reps retrouvées" />
            <Stat value={`${Math.round((result.romM ?? 0) * 100)} cm`} label="hauteur d’une rep" />
            <Stat value={`± ${Math.round((result.spread ?? 0) * 100)} %`} label="régularité" />
          </View>
        )}
        {result.ok && !saved && (
          <TouchableOpacity style={styles.primary} onPress={save} accessibilityRole="button">
            <Text style={styles.primaryText}>Enregistrer l’étalonnage</Text>
          </TouchableOpacity>
        )}
        {saved && <Text style={[styles.text, { color: colors.primaryDark }]}>Enregistré. Le comptage de « {name} » utilise maintenant ces réglages ({history} étalonnage{history > 1 ? 's' : ''}).</Text>}
        <View style={styles.row}>
          <TouchableOpacity style={styles.secondary} onPress={start} accessibilityRole="button">
            <RotateCcw size={16} color={colors.primaryDeep} />
            <Text style={styles.secondaryText}>{saved ? 'Encore un' : 'Refaire'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondary}
            onPress={() => recording.current && exportRecording(recording.current).catch((e) => Alert.alert('Export', String(e)))}
            accessibilityRole="button"
          >
            <Download size={16} color={colors.primaryDeep} />
            <Text style={styles.secondaryText}>Exporter</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => setPhaseBoth('setup')} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Changer d’exercice</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>EXERCICE</Text>
      <TextInput style={styles.input} value={exercise} onChangeText={setExercise} placeholder="Ex. Squat" accessibilityLabel="Exercice" />
      <View style={styles.chips}>
        {QUICK.map((q) => (
          <TouchableOpacity key={q} style={[styles.chip, q === exercise && styles.chipOn]} onPress={() => setExercise(q)} accessibilityRole="button">
            <Text style={[styles.chipText, q === exercise && { color: '#fff' }]}>{q}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>NOMBRE DE REPS</Text>
      <View style={styles.row}>
        <TouchableOpacity style={styles.step} onPress={() => setTarget((t) => Math.max(3, t - 1))} accessibilityRole="button" accessibilityLabel="Une rep de moins">
          <Text style={styles.stepText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.target}>{target}</Text>
        <TouchableOpacity style={styles.step} onPress={() => setTarget((t) => Math.min(10, t + 1))} accessibilityRole="button" accessibilityLabel="Une rep de plus">
          <Text style={styles.stepText}>+</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>
        Fixe le boîtier sur la charge, mets-toi en position de départ, puis appuie sur Commencer. Fais des reps complètes, à ton rythme habituel.
        {history > 0 ? ` Déjà ${history} étalonnage${history > 1 ? 's' : ''} pour cet exercice : un de plus affine le réglage.` : ''}
      </Text>
      <TouchableOpacity style={styles.primary} onPress={start} accessibilityRole="button">
        <Text style={styles.primaryText}>Commencer</Text>
      </TouchableOpacity>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.hint}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 10 },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.primaryDark },
  input: { height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primaryDeep, borderColor: colors.primaryDeep },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: '#2F4A2F' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.bold, fontSize: 22, color: colors.primaryDeep },
  target: { minWidth: 48, textAlign: 'center', fontFamily: fonts.bold, fontSize: 28, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  primary: { height: 54, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  secondary: { flex: 1, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#C6DBC6', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bold, fontSize: 14, color: colors.primaryDeep },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primaryDark },
  resultTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  stats: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  statValue: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryDeep },
  live: { borderRadius: 24, backgroundColor: colors.primaryDeep, padding: 24, minHeight: 460, alignItems: 'center', justifyContent: 'center', gap: 12 },
  liveGo: { backgroundColor: colors.primary },
  liveExercise: { fontFamily: fonts.semibold, fontSize: 14, color: '#C6DBC6', letterSpacing: 1 },
  liveTitle: { fontFamily: fonts.title, fontSize: 30, color: '#fff', textAlign: 'center' },
  liveCount: { fontFamily: fonts.bold, fontSize: 96, lineHeight: 104, color: '#fff' },
  liveSub: { fontFamily: fonts.regular, fontSize: 13, color: '#E8F0E8' },
  liveHint: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: '#E8F0E8', textAlign: 'center', maxWidth: 300 },
  progress: { width: 220, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: '#fff' },
  finish: { marginTop: 12, minWidth: 200, height: 54, borderRadius: 27, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  finishText: { fontFamily: fonts.bold, fontSize: 16, color: colors.primaryDeep },
});
