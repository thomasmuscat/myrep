/**
 * Panneau « en direct » de l'écran de séance, quand un boîtier (ou le simulateur) est connecté.
 * Trois affichages au choix, mémorisés : Courbe (1), Jauge (2), Distance (4, plein écran).
 */
import { memo, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Activity, BarChart3, Maximize2 } from 'lucide-react-native';
import type { LiveFrame } from '../../device/liveMotion';
import type { RepEvent } from '../../device/protocol';
import { fonts } from '../../../constants/theme';
import { LIVE_COLORS as C, liveStats } from './liveStats';
import { estimateReserve } from '../../strength/oneRm';
import { REP_FLAGS } from '../../device/protocol';
import LiveCurveView from './LiveCurveView';
import LiveGaugeView from './LiveGaugeView';
import DistanceView from './DistanceView';

export type LiveViewKind = 'curve' | 'gauge' | 'distance';
const STORAGE_KEY = 'myrep.liveView.v1';

const OPTIONS: { kind: LiveViewKind; label: string; Icon: typeof Activity }[] = [
  { kind: 'curve', label: 'Courbe', Icon: Activity },
  { kind: 'gauge', label: 'Jauge', Icon: BarChart3 },
  { kind: 'distance', label: 'Distance', Icon: Maximize2 },
];

interface Props {
  frame: LiveFrame | null;
  events: RepEvent[];
  count: number;
  target: number;
  title: string;
  /** Nom de l'exercice : sert à estimer les reps en réserve d'après la vitesse. */
  exercise?: string;
}

function LiveSetPanel({ frame, events, count, target, title, exercise }: Props) {
  const [view, setView] = useState<LiveViewKind>('curve');
  const [distanceOpen, setDistanceOpen] = useState(false);
  const stats = useMemo(() => liveStats(events), [events]);
  // Proximité de l'échec d'après le ralentissement de la barre (dès 3 reps, ou échec net).
  const reserve = useMemo(() => {
    if (!exercise || !events.length) return null;
    const r = estimateReserve(events.map((e) => e.meanVelocity), exercise, events.map((e) => (e.flags & REP_FLAGS.partial) !== 0));
    return r && (events.length >= 3 || r.failure) ? r : null;
  }, [events, exercise]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'curve' || v === 'gauge') setView(v);
        if (v === 'distance') setDistanceOpen(true);
      })
      .catch(() => {});
  }, []);

  const choose = (kind: LiveViewKind) => {
    if (kind === 'distance') setDistanceOpen(true);
    else setView(kind);
    AsyncStorage.setItem(STORAGE_KEY, kind).catch(() => {});
  };

  const closeDistance = () => {
    setDistanceOpen(false);
    AsyncStorage.setItem(STORAGE_KEY, view).catch(() => {});
  };

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <View style={styles.countRow}>
          <Text style={styles.count} accessibilityLabel={`${count} répétitions`}>{count}</Text>
          {target > 0 && <Text style={styles.target}>/ {target}</Text>}
          {reserve && (
            <View style={[styles.reserve, reserve.failure && styles.reserveFail]} accessibilityLabel={`Proximité de l'échec : ${reserve.label}`}>
              <Text style={[styles.reserveText, reserve.failure && styles.reserveTextFail]}>{reserve.label}</Text>
            </View>
          )}
        </View>
        <View style={styles.switcher} accessibilityRole="tablist">
          {OPTIONS.map(({ kind, label, Icon }) => {
            const on = kind === 'distance' ? distanceOpen : view === kind && !distanceOpen;
            return (
              <TouchableOpacity
                key={kind}
                onPress={() => choose(kind)}
                style={[styles.option, on && styles.optionOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Affichage ${label}`}
              >
                <Icon size={16} color={on ? C.deep : C.pale} />
                <Text style={[styles.optionText, on && styles.optionTextOn]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {view === 'curve' ? <LiveCurveView frame={frame} stats={stats} /> : <LiveGaugeView frame={frame} stats={stats} />}

      <DistanceView visible={distanceOpen} onClose={closeDistance} stats={stats} count={count} target={target} title={title} />
    </View>
  );
}

export default memo(LiveSetPanel);

const styles = StyleSheet.create({
  panel: { backgroundColor: C.deep, borderRadius: 24, padding: 16, gap: 12, marginBottom: 16 },
  head: { gap: 10 },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  count: { color: C.text, fontFamily: fonts.bold, fontSize: 72, lineHeight: 76, letterSpacing: -2 },
  target: { color: '#8BAD8B', fontFamily: fonts.semibold, fontSize: 24 },
  reserve: { marginLeft: 'auto', alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' },
  reserveFail: { backgroundColor: 'rgba(255,149,0,0.18)' },
  reserveText: { color: C.pale, fontFamily: fonts.semibold, fontSize: 13 },
  reserveTextFail: { color: C.warn },
  switcher: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 3, gap: 2 },
  option: { flex: 1, minHeight: 44, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  optionOn: { backgroundColor: '#D8E8D8' },
  optionText: { color: C.pale, fontFamily: fonts.semibold, fontSize: 13 },
  optionTextOn: { color: C.deep },
});
