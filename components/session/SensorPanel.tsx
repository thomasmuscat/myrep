/**
 * Bandeau capteur de l'écran de séance :
 * - source du comptage (boîtier, simulateur ou manuel) ;
 * - tempo cible et tempo mesuré sur la dernière rep ;
 * - commandes du simulateur pour tester à la main sans boîtier.
 */
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Bluetooth, BluetoothOff, FlaskConical, Play, Square } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { DeviceManager, useDevice } from '@/components/device/DeviceManager';
import { parseTempo, tempoAdherence, type RepEvent } from '@/components/device/protocol';
import { SIM_SCENARIOS, type SimulatedRepKind } from '@/components/device/simulatorTransport';

interface Props {
  tempo?: string | null;
  lastRep: RepEvent | null;
  setActive: boolean;
}

const SIM_ACTIONS: { kind: SimulatedRepKind; label: string }[] = [
  { kind: 'good', label: 'Rep propre' },
  { kind: 'slow', label: 'Rep lente' },
  { kind: 'partial', label: 'Amplitude partielle' },
  { kind: 'bounce', label: 'Rebond' },
];

export default function SensorPanel({ tempo, lastRep, setActive }: Props) {
  const device = useDevice();
  const [autoRunning, setAutoRunning] = useState(false);
  const connected = device.status === 'connected' && device.device;
  const isSimulator = connected && device.device?.transport === 'simulator';
  const target = parseTempo(tempo);

  // La série auto s'arrête d'elle-même (objectif atteint ou fin de série).
  useEffect(() => {
    if (!autoRunning) return;
    const timer = setInterval(() => {
      if (!DeviceManager.simulator.isAutoRunning) setAutoRunning(false);
    }, 500);
    return () => clearInterval(timer);
  }, [autoRunning]);

  const toggleAuto = () => {
    if (DeviceManager.simulator.isAutoRunning) {
      DeviceManager.simulator.stopAuto();
      setAutoRunning(false);
    } else {
      DeviceManager.simulator.startAuto();
      setAutoRunning(true);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.sourceRow}
        onPress={() => router.push('/workout/connect-device')}
        accessibilityRole="button"
        accessibilityLabel="Réglages du boîtier"
      >
        {isSimulator ? (
          <FlaskConical size={16} color={colors.warning} />
        ) : connected ? (
          <Bluetooth size={16} color={colors.primary} />
        ) : (
          <BluetoothOff size={16} color={colors.textMuted} />
        )}
        <Text style={styles.sourceText}>
          {isSimulator
            ? 'Simulateur actif — séance de test, non enregistrée'
            : connected
              ? `${device.device?.name} · comptage automatique`
              : 'Comptage manuel · connecter le boîtier'}
        </Text>
        {connected && device.device?.batteryPercent != null && (
          <Text style={styles.battery}>{device.device.batteryPercent} %</Text>
        )}
      </TouchableOpacity>

      {target && (
        <View style={styles.tempoRow}>
          <Text style={styles.tempoLabel}>Tempo cible</Text>
          <Text style={styles.tempoValue}>{tempo}</Text>
          {lastRep && (
            <Text style={styles.tempoMeasured}>
              Desc. {(lastRep.eccentricMs / 1000).toFixed(1)} s · Mont. {(lastRep.concentricMs / 1000).toFixed(1)} s ·{' '}
              {tempoAdherence(lastRep, target)} %
            </Text>
          )}
        </View>
      )}

      {isSimulator && (
        <View style={styles.simulator}>
          <Text style={styles.simTitle}>Jouer une série type</Text>
          <Text style={styles.simHint}>Pour voir comment l'analyse et le coach réagissent.</Text>
          <View style={styles.scenarioList}>
            {SIM_SCENARIOS.map((scenario) => (
              <TouchableOpacity
                key={scenario.id}
                style={[styles.scenarioButton, !setActive && styles.disabled]}
                disabled={!setActive}
                onPress={() => DeviceManager.simulator.runScenario(scenario.id)}
                accessibilityRole="button"
              >
                <Text style={styles.scenarioLabel}>{scenario.label}</Text>
                <Text style={styles.scenarioHint}>{scenario.hint}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.simTitle}>Ou rep par rep</Text>
          <View style={styles.simGrid}>
            {SIM_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.kind}
                style={[styles.simButton, !setActive && styles.disabled]}
                disabled={!setActive}
                onPress={() => DeviceManager.simulator.simulateRep(action.kind)}
              >
                <Text style={styles.simButtonText}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.autoButton, !setActive && styles.disabled]}
            disabled={!setActive}
            onPress={toggleAuto}
          >
            {autoRunning ? <Square size={14} color={colors.textOnPrimary} /> : <Play size={14} color={colors.textOnPrimary} />}
            <Text style={styles.autoButtonText}>{autoRunning ? 'Arrêter la série auto' : 'Série automatique au tempo'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  simHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: -4,
  },
  scenarioList: {
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  scenarioButton: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  scenarioLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.text,
  },
  scenarioHint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  container: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  sourceText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.text,
  },
  battery: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tempoRow: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  tempoLabel: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  tempoValue: {
    fontFamily: fonts.title,
    fontSize: 24,
    color: colors.primary,
  },
  tempoMeasured: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
    marginTop: 2,
  },
  simulator: {
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.35)',
    backgroundColor: 'rgba(255, 149, 0, 0.06)',
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  simTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.text,
  },
  simGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  simButton: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  simButtonText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.text,
  },
  autoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warning,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
  },
  autoButtonText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textOnPrimary,
  },
  disabled: {
    opacity: 0.4,
  },
});
