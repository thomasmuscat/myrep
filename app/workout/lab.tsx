/**
 * Mode labo : pour régler l'algorithme sur de vraies séries.
 *
 * Par défaut : ÉTALONNAGE (components/lab/CalibrationFlow.tsx) — tu choisis l'exercice et un
 * nombre de reps, tu fais tes reps sans toucher au téléphone, l'app sait qu'il y en a N et règle
 * le comptage de cet exercice.
 *
 * Mode avancé « enregistrement libre » (ci-dessous) :
 * 1. Tu choisis l'exercice et tu lances l'enregistrement.
 * 2. Tu fais ta série ; à chaque mouvement, tu appuies sur ce que TU as fait (rep complète,
 *    demi-rep, parasite). L'algorithme compte en parallèle.
 * 3. À la fin, tu compares les deux et tu exportes le fichier (mesures brutes + tes annotations)
 *    pour l'envoyer : il sert à améliorer l'algorithme.
 */
import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Circle, Download, FlaskConical, Square } from 'lucide-react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { DeviceManager, useDevice } from '@/components/device/DeviceManager';
import { SIM_SCENARIOS } from '@/components/device/simulatorTransport';
import type { MovementVerdict } from '@/components/device/repDetector';
import { addSamples, createRecording, scoreRecording, type LabelKind, type LabRecording, type RecordingScore } from '@/components/device/labRecording';
import { exportRecording } from '@/components/lab/exportRecording';
import CalibrationFlow from '@/components/lab/CalibrationFlow';

const LABELS: { kind: LabelKind; text: string; color: string }[] = [
  { kind: 'rep', text: 'Rep complète', color: colors.primary },
  { kind: 'partial', text: 'Demi-rep', color: colors.warning },
  { kind: 'parasite', text: 'Parasite', color: colors.textSecondary },
];

const VERDICT_TEXT: Record<MovementVerdict['kind'], string> = {
  rep: 'Rep',
  partial: 'Demi-rep',
  ignored: 'Ignoré',
};

export default function LabScreen() {
  const device = useDevice();
  const connected = device.status === 'connected' && device.device;
  const isSimulator = device.device?.transport === 'simulator';
  const [mode, setMode] = useState<'calib' | 'free'>('calib');
  const [exercise, setExercise] = useState('Squat');
  const [recording, setRecording] = useState(false);
  const [verdicts, setVerdicts] = useState<MovementVerdict[]>([]);
  const [labels, setLabels] = useState<LabelKind[]>([]);
  const [sampleCount, setSampleCount] = useState(0);
  const [result, setResult] = useState<{ recording: LabRecording; score: RecordingScore } | null>(null);
  const current = useRef<LabRecording | null>(null);
  const lastSampleT = useRef(0);

  // Abonnements aux mesures brutes et aux décisions de l'algorithme pendant l'enregistrement.
  useEffect(() => {
    if (!recording) return;
    const offSamples = DeviceManager.raw.onSamples((samples) => {
      if (!current.current || samples.length === 0) return;
      addSamples(current.current, samples);
      lastSampleT.current = samples[samples.length - 1].t;
      setSampleCount(current.current.samples.length);
    });
    const offVerdicts = DeviceManager.raw.onVerdict((verdict) => {
      current.current?.detected.push(verdict);
      setVerdicts((prev) => [verdict, ...prev].slice(0, 30));
    });
    return () => {
      offSamples();
      offVerdicts();
    };
  }, [recording]);

  // Si on quitte l'écran en plein enregistrement, on arrête proprement.
  useEffect(() => () => {
    DeviceManager.endSet();
  }, []);

  const start = async () => {
    current.current = createRecording(exercise.trim() || 'Exercice', device.device?.name ?? 'inconnu');
    setVerdicts([]);
    setLabels([]);
    setSampleCount(0);
    setResult(null);
    setRecording(true);
    await DeviceManager.startSet({ exerciseName: exercise.trim() || 'Exercice', targetReps: 0, loadKg: 0 });
  };

  const stop = async () => {
    await DeviceManager.endSet();
    setRecording(false);
    const rec = current.current;
    if (!rec) return;
    setResult({ recording: rec, score: scoreRecording(rec) });
  };

  const label = (kind: LabelKind) => {
    if (!current.current) return;
    current.current.labels.push({ t: lastSampleT.current, kind });
    setLabels((prev) => [...prev, kind]);
  };

  const counted = verdicts.filter((v) => v.kind !== 'ignored').length;
  const yours = labels.filter((l) => l !== 'parasite').length;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()} accessibilityLabel="Retour">
          <ArrowLeft size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Mode labo</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!connected ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>Connecte d'abord le boîtier (ou le simulateur).</Text>
            <TouchableOpacity style={styles.primary} onPress={() => router.push('/workout/connect-device')}>
              <Text style={styles.primaryText}>Connecter</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.modes} accessibilityRole="tablist">
              {([['calib', 'Étalonner un exercice'], ['free', 'Enregistrement libre']] as const).map(([id, text]) => (
                <TouchableOpacity
                  key={id}
                  style={[styles.modeItem, mode === id && styles.modeOn]}
                  onPress={() => !recording && setMode(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === id }}
                >
                  <Text style={[styles.modeText, mode === id && styles.modeTextOn]}>{text}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {mode === 'calib' ? <CalibrationFlow /> : (
            <>
            <View style={styles.card}>
              <Text style={styles.label}>Exercice</Text>
              <TextInput
                style={styles.input}
                value={exercise}
                onChangeText={setExercise}
                editable={!recording}
                placeholder="Ex. Squat, Développé couché, Tirage vertical"
              />
              <Text style={styles.hint}>
                Fixe le boîtier sur la charge : la barre, le haltère, ou la pile de poids pour les machines et les poulies.
              </Text>
              <TouchableOpacity style={[styles.primary, recording && styles.stop]} onPress={recording ? stop : start}>
                {recording ? <Square size={16} color="#fff" /> : <Circle size={16} color="#fff" fill="#fff" />}
                <Text style={styles.primaryText}>{recording ? 'Arrêter l\'enregistrement' : 'Démarrer l\'enregistrement'}</Text>
              </TouchableOpacity>
            </View>

            {recording && (
              <>
                <View style={styles.counters}>
                  <View style={styles.counter}>
                    <Text style={styles.counterValue}>{yours}</Text>
                    <Text style={styles.counterLabel}>Tes reps</Text>
                  </View>
                  <View style={styles.counter}>
                    <Text style={styles.counterValue}>{counted}</Text>
                    <Text style={styles.counterLabel}>Algorithme</Text>
                  </View>
                  <View style={styles.counter}>
                    <Text style={styles.counterValue}>{Math.round(sampleCount / 100)} s</Text>
                    <Text style={styles.counterLabel}>Enregistré</Text>
                  </View>
                </View>

                <Text style={styles.sectionTitle}>Ce que tu viens de faire</Text>
                <View style={styles.labelRow}>
                  {LABELS.map((l) => (
                    <TouchableOpacity key={l.kind} style={[styles.labelButton, { borderColor: l.color }]} onPress={() => label(l.kind)}>
                      <Text style={[styles.labelText, { color: l.color }]}>{l.text}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.hint}>Appuie juste après chaque mouvement. Un geste parasite = sortir la barre, la reposer, ajuster sa prise…</Text>

                {isSimulator && (
                  <View style={styles.simRow}>
                    {SIM_SCENARIOS.map((s) => (
                      <TouchableOpacity key={s.id} style={styles.simButton} onPress={() => DeviceManager.simulator.runScenario(s.id)}>
                        <Text style={styles.simText}>{s.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <Text style={styles.sectionTitle}>Décisions de l'algorithme</Text>
                {verdicts.length === 0 && <Text style={styles.hint}>Aucun mouvement détecté pour l'instant.</Text>}
                {verdicts.map((v, i) => (
                  <View key={`${v.startMs}-${i}`} style={styles.verdict}>
                    <Text style={[styles.verdictKind, v.kind === 'partial' && styles.partial, v.kind === 'ignored' && styles.muted]}>
                      {VERDICT_TEXT[v.kind]}
                    </Text>
                    <Text style={styles.verdictDetail}>
                      {Math.round(v.displacementM * 100)} cm · {v.meanVelocity.toFixed(2)} m/s
                      {v.romPercent != null ? ` · ${v.romPercent} %` : ''}
                      {v.reason ? ` · ${v.reason}` : ''}
                    </Text>
                  </View>
                ))}
              </>
            )}

            {result && (
              <View style={styles.card}>
                <View style={styles.resultHeader}>
                  <FlaskConical size={18} color={colors.primary} />
                  <Text style={styles.resultTitle}>
                    {result.score.errors === 0 ? 'L\'algorithme est d\'accord avec toi' : `${result.score.errors} écart(s) avec tes annotations`}
                  </Text>
                </View>
                <Text style={styles.cardText}>
                  Toi : {result.score.expectedReps} reps dont {result.score.expectedPartials} demi-reps.{'\n'}
                  Algorithme : {result.score.detectedReps} reps dont {result.score.detectedPartials} demi-reps.
                </Text>
                <TouchableOpacity
                  style={styles.primary}
                  onPress={() => exportRecording(result.recording).catch((e) => Alert.alert('Export', String(e)))}
                >
                  <Download size={16} color="#fff" />
                  <Text style={styles.primaryText}>Exporter le fichier</Text>
                </TouchableOpacity>
                <Text style={styles.hint}>Envoie ce fichier pour régler l'algorithme sur tes vraies séries.</Text>
              </View>
            )}
            </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text },
  content: { padding: spacing.xl, gap: spacing.md, paddingBottom: 60 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  cardText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
  input: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.md, marginTop: spacing.xs },
  stop: { backgroundColor: colors.danger },
  primaryText: { fontFamily: fonts.semibold, fontSize: 15, color: '#fff' },
  counters: { flexDirection: 'row', gap: spacing.sm },
  counter: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' },
  counterValue: { fontFamily: fonts.title, fontSize: 28, color: colors.text },
  counterLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, marginTop: spacing.sm },
  labelRow: { flexDirection: 'row', gap: spacing.sm },
  labelButton: { flex: 1, borderWidth: 2, borderRadius: radius.md, paddingVertical: spacing.lg, alignItems: 'center', backgroundColor: colors.surface },
  labelText: { fontFamily: fonts.semibold, fontSize: 14 },
  simRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  simButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: 'rgba(255, 149, 0, 0.12)' },
  simText: { fontFamily: fonts.medium, fontSize: 13, color: colors.warning },
  verdict: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.sm },
  verdictKind: { width: 70, fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
  muted: { color: colors.textSecondary },
  partial: { color: colors.warning },
  verdictDetail: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  modes: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#E8ECE8' },
  modeItem: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  modeOn: { backgroundColor: colors.surface },
  modeText: { fontFamily: fonts.bold, fontSize: 13, color: '#4B5563', textAlign: 'center' },
  modeTextOn: { color: colors.primaryDeep },
});
