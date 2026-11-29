import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** Stockage local (appareil). Aucune donnée personnelle n'est envoyée sans action explicite. */
export const persistStorage = createJSONStorage(() => AsyncStorage);
