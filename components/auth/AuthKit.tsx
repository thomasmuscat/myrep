/**
 * Briques des écrans de connexion et de création du profil (refonte, maquette « mix A + B ») :
 * champ avec libellé, bouton principal arrondi avec pastille flèche, bouton secondaire, message,
 * en-tête d'étapes.
 */
import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View, type TextInputProps } from 'react-native';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react-native';
import { colors, fonts } from '../../constants/theme';

export const authColors = { deep: colors.primaryDeep, ringStrong: 'rgba(198,219,198,0.26)', pale: '#C6DBC6' } as const;

type FieldProps = TextInputProps & { label: string; unit?: string; secret?: boolean };
/** Référence d'un champ (pour passer au suivant avec « Suivant » au clavier). */
export type FieldRef = ComponentRef<typeof TextInput>;

export const Field = forwardRef<FieldRef, FieldProps>(function Field({ label, unit, secret, style, ...input }, ref) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secret && !shown}
          style={[styles.input, (unit || secret) && { paddingRight: secret ? 56 : 40 }, unit && styles.inputNumber, style]}
          {...input}
        />
        {unit && <Text style={styles.unit} pointerEvents="none">{unit}</Text>}
        {secret && (
          <TouchableOpacity
            style={styles.eye}
            onPress={() => setShown((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            {shown ? <EyeOff size={20} color={colors.textSecondary} /> : <Eye size={20} color={colors.textSecondary} />}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

export function PrimaryButton({ label, onPress, loading, disabled }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <TouchableOpacity
      style={[styles.primary, (disabled || loading) && { opacity: 0.7 }]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!disabled }}
    >
      <Text style={styles.primaryText}>{label}</Text>
      <View style={styles.primaryArrow}>
        {loading ? <ActivityIndicator size="small" color="#fff" /> : <ArrowRight size={20} color="#fff" />}
      </View>
    </TouchableOpacity>
  );
}

export function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.secondary} onPress={onPress} accessibilityRole="button">
      <Text style={styles.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Notice({ children, tone = 'error', onPress }: { children: ReactNode; tone?: 'error' | 'info'; onPress?: () => void }) {
  const box = (
    <View style={[styles.notice, tone === 'info' ? styles.noticeInfo : styles.noticeError]} accessibilityLiveRegion="polite">
      <Text style={[styles.noticeText, tone === 'info' ? { color: '#2F4A2F' } : { color: '#9A3412' }]}>{children}</Text>
    </View>
  );
  return onPress ? <TouchableOpacity onPress={onPress} accessibilityRole="button">{box}</TouchableOpacity> : box;
}

/** Retour + « Étape n sur 2 » + barre de progression. */
export function StepHeader({ step, onBack }: { step: 1 | 2; onBack: () => void }) {
  return (
    <View style={styles.stepHeader}>
      <TouchableOpacity style={styles.back} onPress={onBack} accessibilityRole="button" accessibilityLabel="Retour">
        <ArrowLeft size={20} color={colors.text} />
      </TouchableOpacity>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={styles.label}>ÉTAPE {step} SUR 2</Text>
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 2, now: step }}>
          <View style={[styles.bar, { backgroundColor: colors.primary }]} />
          <View style={[styles.bar, { backgroundColor: step === 2 ? colors.primary : '#D8E0D8' }]} />
        </View>
      </View>
    </View>
  );
}

export const authStyles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 30, color: colors.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.textSecondary, marginTop: 6 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primaryDark },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.textSecondary, textAlign: 'center' },
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: colors.primaryDark },
  input: { height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  inputNumber: { height: 56, fontFamily: fonts.bold, fontSize: 20, paddingHorizontal: 14 },
  unit: { position: 'absolute', right: 12, top: 19, fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
  eye: { position: 'absolute', right: 4, top: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  primary: { height: 58, borderRadius: 29, backgroundColor: colors.primaryDeep, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 26, paddingRight: 7 },
  primaryText: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  primaryArrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  secondary: { height: 52, borderRadius: 26, borderWidth: 1, borderColor: '#D8E0D8', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primaryDeep },
  notice: { borderRadius: 12, padding: 12 },
  noticeError: { backgroundColor: '#FFF1E8' },
  noticeInfo: { backgroundColor: colors.primaryTint },
  noticeText: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 6, borderRadius: 3 },
});
