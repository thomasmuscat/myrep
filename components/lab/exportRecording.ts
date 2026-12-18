/** Partage un enregistrement du Labo (fichier JSON) : feuille de partage du téléphone, ou téléchargement sur le web. */
import { Alert, Platform } from 'react-native';
import type { LabRecording } from '../device/labRecording';

export async function exportRecording(recording: LabRecording) {
  const name = `myrep-labo-${recording.exercise.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${recording.createdAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
  const content = JSON.stringify(recording);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }
  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Envoyer l\'enregistrement' });
  } else {
    Alert.alert('Enregistrement', `Fichier enregistré : ${file.uri}`);
  }
}
