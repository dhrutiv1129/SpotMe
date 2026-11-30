import AsyncStorage from '@react-native-async-storage/async-storage';

export interface EquipmentSettings {
  equipment: string[];
  beginnerOnly: boolean;
}

export function defaultEquipmentSettings(): EquipmentSettings {
  return {equipment: ['bodyweight', 'dumbbell'], beginnerOnly: false};
}

const storageKey = (userId: number) => `spotme-equipment-v1-${userId}`;

/** Loads only this account's equipment choices. */
export async function loadEquipmentSettings(userId: number): Promise<EquipmentSettings> {
  try {
    const stored = await AsyncStorage.getItem(storageKey(userId));
    if (stored === null) return defaultEquipmentSettings();
    const value = JSON.parse(stored);
    if (!value || !Array.isArray(value.equipment) ||
        !value.equipment.every((item: unknown) => typeof item === 'string' && item.trim().length > 0) ||
        typeof value.beginnerOnly !== 'boolean') throw new Error('Invalid equipment settings');
    return {equipment: [...new Set<string>(value.equipment)], beginnerOnly: value.beginnerOnly};
  } catch {
    throw new Error('Your gym equipment could not be loaded. Please try again.');
  }
}

export async function saveEquipmentSettings(userId: number, settings: EquipmentSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(settings));
  } catch {
    throw new Error('Your gym equipment was not saved. Your choices are still here. Please try again.');
  }
}
