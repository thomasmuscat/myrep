import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Bluetooth,
  BluetoothSearching,
  CircleCheck,
  FlaskConical,
  Gauge,
  Info,
  Lightbulb,
  Unplug,
} from 'lucide-react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { DeviceManager, useDevice, useDeviceAvailability } from '@/components/device/DeviceManager';
import { DeviceState, PROTOCOL_VERSION } from '@/components/device/protocol';
import type { TransportKind } from '@/components/device/types';

const signalLabel = (rssi: number | null) => {
  if (rssi == null) return '—';
  if (rssi >= -65) return 'Excellent';
  if (rssi >= -75) return 'Bon';
  if (rssi >= -85) return 'Moyen';
  return 'Faible';
};

export default function ConnectDeviceScreen() {
  const device = useDevice();
  const availability = useDeviceAvailability(device.mode);
  const [busy, setBusy] = useState<string | null>(null);

  const connected = device.status === 'connected' && device.device;
  const scanning = device.status === 'scanning';

  useEffect(() => () => DeviceManager.stopScan(), []);

  const run = async (label: string, action: () => Promise<unknown>) => {
    setBusy(label);
    try {
      await action();
    } catch (error) {
      Alert.alert('Boîtier', error instanceof Error ? error.message : 'Action impossible');
    } finally {
      setBusy(null);
    }
  };

  const selectMode = (mode: TransportKind) => run('mode', () => DeviceManager.setMode(mode));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} accessibilityLabel="Retour">
          <ArrowLeft size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Boîtier MyRep</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Choix du mode */}
        <Text style={styles.sectionTitle}>Mode de connexion</Text>
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeCard, device.mode === 'ble' && styles.modeCardActive]}
            onPress={() => selectMode('ble')}
            accessibilityRole="radio"
            accessibilityState={{ selected: device.mode === 'ble' }}
          >
            <Bluetooth size={22} color={device.mode === 'ble' ? colors.primary : colors.textMuted} />
            <Text style={styles.modeTitle}>Bluetooth</Text>
            <Text style={styles.modeText}>Le vrai boîtier</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeCard, device.mode === 'simulator' && styles.modeCardActive]}
            onPress={() => selectMode('simulator')}
            accessibilityRole="radio"
            accessibilityState={{ selected: device.mode === 'simulator' }}
          >
            <FlaskConical size={22} color={device.mode === 'simulator' ? colors.warning : colors.textMuted} />
            <Text style={styles.modeTitle}>Simulateur</Text>
            <Text style={styles.modeText}>Tester à la main</Text>
          </TouchableOpacity>
        </View>

        {device.mode === 'simulator' && (
          <View style={styles.notice}>
            <Info size={16} color={colors.warning} />
            <Text style={styles.noticeText}>
              Le simulateur se comporte comme le boîtier (mêmes paquets Bluetooth). Pendant une séance, des boutons
              permettent de déclencher des répétitions. Ses données ne comptent jamais dans le Power Index.
            </Text>
          </View>
        )}

        {device.mode === 'ble' && availability && !availability.available && (
          <View style={styles.notice}>
            <Info size={16} color={colors.warning} />
            <Text style={styles.noticeText}>{availability.reason}</Text>
          </View>
        )}

        {device.error && device.status === 'error' && (
          <View style={[styles.notice, styles.noticeDanger]}>
            <Info size={16} color={colors.danger} />
            <Text style={styles.noticeText}>{device.error}</Text>
          </View>
        )}

        {/* Boîtier connecté */}
        {connected ? (
          <>
            <Text style={styles.sectionTitle}>Connecté</Text>
            <View style={styles.card}>
              <View style={styles.deviceHeader}>
                <View style={styles.deviceIcon}>
                  <CircleCheck size={22} color={colors.success} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.deviceName}>{device.device!.name}</Text>
                  <Text style={styles.deviceSub}>
                    {device.deviceState === DeviceState.Calibrating
                      ? 'Calibration en cours…'
                      : device.deviceState === DeviceState.SetActive
                        ? 'Série en cours'
                        : 'Prêt'}
                  </Text>
                </View>
              </View>

              <View style={styles.stats}>
                <Stat label="Batterie" value={device.device!.batteryPercent != null ? `${device.device!.batteryPercent} %` : '—'} />
                <Stat label="Signal" value={signalLabel(device.device!.rssi)} />
                <Stat label="Firmware" value={device.device!.firmwareRevision ?? '—'} />
              </View>

              <View style={styles.actions}>
                <ActionButton
                  icon={<Gauge size={16} color={colors.primary} />}
                  label="Calibrer"
                  loading={busy === 'calibrate'}
                  onPress={() => run('calibrate', () => DeviceManager.calibrate())}
                />
                <ActionButton
                  icon={<Lightbulb size={16} color={colors.primary} />}
                  label="Identifier"
                  loading={busy === 'identify'}
                  onPress={() => run('identify', () => DeviceManager.identify())}
                />
                <ActionButton
                  icon={<Unplug size={16} color={colors.danger} />}
                  label="Déconnecter"
                  danger
                  loading={busy === 'disconnect'}
                  onPress={() => run('disconnect', () => DeviceManager.disconnect())}
                />
              </View>
              <Text style={styles.hint}>
                Pas besoin de calibrer : l'application apprend toute seule l'amplitude de chaque exercice sur tes premières
                répétitions complètes. « Calibrer » lui fait réapprendre celle de l'exercice en cours.
              </Text>
              <TouchableOpacity
                style={styles.labButton}
                onPress={() => router.push('/workout/lab')}
                accessibilityRole="button"
              >
                <FlaskConical size={18} color={colors.primary} />
                <View style={styles.labText}>
                  <Text style={styles.labTitle}>Mode labo</Text>
                  <Text style={styles.labHint}>Enregistrer des séries et vérifier le comptage de l'algorithme</Text>
                </View>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Appareils</Text>
            <TouchableOpacity
              style={[styles.primaryButton, (scanning || (device.mode === 'ble' && availability?.available === false)) && styles.disabled]}
              disabled={scanning || (device.mode === 'ble' && availability?.available === false)}
              onPress={() => run('scan', () => DeviceManager.scan())}
            >
              {scanning ? <ActivityIndicator color={colors.textOnPrimary} /> : <BluetoothSearching size={18} color={colors.textOnPrimary} />}
              <Text style={styles.primaryButtonText}>{scanning ? 'Recherche…' : 'Rechercher'}</Text>
            </TouchableOpacity>

            {device.discovered.map((d) => (
              <TouchableOpacity
                key={d.id}
                style={styles.card}
                onPress={() => run(`connect-${d.id}`, () => DeviceManager.connect(d.id))}
              >
                <View style={styles.deviceHeader}>
                  <View style={styles.deviceIcon}>
                    {d.id === 'simulator' ? <FlaskConical size={20} color={colors.warning} /> : <Bluetooth size={20} color={colors.primary} />}
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.deviceName}>{d.name}</Text>
                    <Text style={styles.deviceSub}>Signal {signalLabel(d.rssi).toLowerCase()}</Text>
                  </View>
                  {busy === `connect-${d.id}` ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Text style={styles.connectText}>Connecter</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}

            {!scanning && device.discovered.length === 0 && device.mode === 'ble' && (
              <Text style={styles.hint}>
                Allumez le boîtier (la LED clignote) et gardez-le à moins d'un mètre du téléphone.
              </Text>
            )}
          </>
        )}

        <Text style={styles.footer}>Protocole MyRep BLE v{PROTOCOL_VERSION}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  loading,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  loading?: boolean;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.actionButton} onPress={onPress} disabled={loading}>
      {loading ? <ActivityIndicator size="small" color={colors.primary} /> : icon}
      <Text style={[styles.actionText, danger && { color: colors.danger }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  labButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.surface,
  },
  labText: { flex: 1 },
  labTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  labHint: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  title: { fontFamily: fonts.title, fontSize: 24, color: colors.text },
  content: { paddingHorizontal: spacing.xl, paddingBottom: 40 },
  sectionTitle: {
    fontFamily: fonts.title,
    fontSize: 18,
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  modeRow: { flexDirection: 'row', gap: spacing.md },
  modeCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  modeCardActive: { borderColor: colors.primary },
  modeTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, marginTop: spacing.sm },
  modeText: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary },
  notice: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 149, 0, 0.1)',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  noticeDanger: { backgroundColor: 'rgba(255, 59, 48, 0.1)' },
  noticeText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.text, lineHeight: 18 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  deviceHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  deviceIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  deviceName: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  deviceSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  connectText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primary },
  stats: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  statValue: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, marginTop: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingVertical: spacing.md,
  },
  actionText: { fontFamily: fonts.medium, fontSize: 13, color: colors.primary },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    marginBottom: spacing.md,
  },
  primaryButtonText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.textOnPrimary },
  disabled: { opacity: 0.5 },
  hint: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, marginTop: spacing.md, lineHeight: 18 },
  footer: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, textAlign: 'center', marginTop: 32 },
});
