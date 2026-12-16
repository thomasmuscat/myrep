/**
 * Profil › Mon boîtier et Pendant la série (refonte).
 * - État du boîtier : connexion, batterie, version du firmware ;
 * - Amplitudes apprises par exercice, avec « Réapprendre » (utile après un changement de
 *   réglage du banc, de prise ou de personne) ;
 * - Affichage par défaut pendant la série et vibration à chaque rep.
 */
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bluetooth, ChevronRight } from 'lucide-react-native';
import { colors, fonts } from '../../constants/theme';
import { DeviceManager, useDevice } from '../device/DeviceManager';
import { getLiveViewPref, getVibratePref, setLiveViewPref, setVibratePref, type LiveViewPref } from '../session/sessionPrefs';

const VIEWS: { kind: LiveViewPref; label: string }[] = [
  { kind: 'curve', label: 'Courbe' },
  { kind: 'gauge', label: 'Jauge' },
  { kind: 'distance', label: 'Distance' },
];

/** Version du firmware qui envoie les mesures à 100 Hz (voir firmware 1.4.0). */
const FIRMWARE_100HZ = '1.4.0';

const olderThan = (version: string | null, target: string) => {
  if (!version) return false;
  const a = version.split('.').map(Number), b = target.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
};

export default function DeviceAndSessionCard() {
  const snapshot = useDevice();
  const device = snapshot.status === 'connected' ? snapshot.device : null;
  const [amplitudes, setAmplitudes] = useState(() => DeviceManager.learnedAmplitudes());
  const [view, setView] = useState<LiveViewPref>('curve');
  const [vibrate, setVibrate] = useState(true);

  useFocusEffect(useCallback(() => setAmplitudes(DeviceManager.learnedAmplitudes()), []));
  useEffect(() => {
    getLiveViewPref().then(setView).catch(() => {});
    getVibratePref().then(setVibrate).catch(() => {});
  }, []);

  const statusText = device
    ? device.transport === 'simulator' ? 'Simulateur' : 'Connecté'
    : snapshot.status === 'scanning' || snapshot.status === 'connecting' ? 'Connexion…' : 'Non connecté';

  return (
    <View style={styles.stack}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>Mon boîtier</Text>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: device ? colors.success : colors.borderStrong }]} />
            <Text style={styles.statusText}>{statusText}</Text>
          </View>
        </View>

        {device ? (
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{device.batteryPercent !== null ? `${device.batteryPercent} %` : '–'}</Text>
              <Text style={styles.tileLabel}>batterie</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue} numberOfLines={1}>{device.name}</Text>
              <Text style={styles.tileLabel}>{device.transport === 'simulator' ? 'test' : 'Bluetooth'}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{device.firmwareRevision ?? '–'}</Text>
              <Text style={styles.tileLabel}>firmware</Text>
            </View>
          </View>
        ) : null}

        {device && device.transport !== 'simulator' && olderThan(device.firmwareRevision, FIRMWARE_100HZ) ? (
          <View style={styles.note}>
            <Text style={styles.noteText}>
              Firmware {FIRMWARE_100HZ} disponible : 100 mesures par seconde, demi-reps et vitesse plus précises.
            </Text>
          </View>
        ) : null}

        <TouchableOpacity style={styles.manage} onPress={() => router.push('/workout/connect-device')} accessibilityRole="button">
          <Bluetooth size={18} color={colors.primaryDark} />
          <Text style={styles.manageText}>{device ? 'Gérer le boîtier' : 'Connecter le boîtier'}</Text>
          <ChevronRight size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={styles.subTitle}>Amplitudes apprises</Text>
        {amplitudes.length === 0 ? (
          <Text style={styles.muted}>
            Aucune pour l’instant : l’amplitude de chaque exercice s’apprend toute seule, dès 2 reps de même hauteur.
          </Text>
        ) : (
          amplitudes.map((a) => (
            <View key={a.exercise} style={styles.ampRow}>
              <Text style={styles.ampName} numberOfLines={1}>{a.exercise}</Text>
              <Text style={styles.ampValue}>{Math.round(a.romM * 100)} cm</Text>
              <TouchableOpacity
                style={styles.relearn}
                accessibilityRole="button"
                accessibilityLabel={`Réapprendre l’amplitude : ${a.exercise}`}
                onPress={() => {
                  DeviceManager.forgetAmplitude(a.exercise);
                  setAmplitudes(DeviceManager.learnedAmplitudes());
                }}
              >
                <Text style={styles.relearnText}>Réapprendre</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Pendant la série</Text>
        <Text style={styles.muted}>Affichage par défaut</Text>
        <View style={styles.segment}>
          {VIEWS.map((v) => {
            const on = v.kind === view;
            return (
              <TouchableOpacity
                key={v.kind}
                style={[styles.segmentItem, on && styles.segmentOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setView(v.kind);
                  setLiveViewPref(v.kind);
                }}
              >
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{v.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <Text style={styles.toggleTitle}>Vibration à chaque rep</Text>
            <Text style={styles.muted}>Courte pour une rep complète, double pour une demi-rep</Text>
          </View>
          <Switch
            value={vibrate}
            onValueChange={(on) => {
              setVibrate(on);
              setVibratePref(on);
            }}
            trackColor={{ false: '#D1D1D6', true: colors.primary }}
            thumbColor="#fff"
            accessibilityLabel="Vibration à chaque rep"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { marginHorizontal: 20, marginBottom: 20, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  subTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, marginTop: 4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primaryDark },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: colors.surfaceMuted },
  tileValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  tileLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary },
  note: { padding: 10, borderRadius: 12, backgroundColor: colors.primaryTint },
  noteText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.text },
  manage: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  manageText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  ampRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  ampName: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  ampValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  relearn: { minHeight: 36, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
  relearnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primaryDark },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#E8ECE8' },
  segmentItem: { flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: '#fff' },
  segmentText: { fontFamily: fonts.bold, fontSize: 14, color: '#4B5563' },
  segmentTextOn: { color: colors.primaryDeep },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  toggleTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
});
