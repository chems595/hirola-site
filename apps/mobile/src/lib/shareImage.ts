/**
 * Capture d'une vue en image puis partage natif. Sur le Web (ou si indisponible), `false` :
 * l'appelant se rabat sur le partage texte.
 */
import { Platform } from 'react-native';

export async function shareViewAsImage(view: unknown): Promise<boolean> {
  if (!view || Platform.OS === 'web') return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { captureRef } = require('react-native-view-shot');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sharing = require('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) return false;
    const uri: string = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png' });
    return true;
  } catch {
    return false;
  }
}
