import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { ScreenBrightness } from '@capacitor-community/screen-brightness';

let savedBrightness: number | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;

/**
 * Sets screen brightness to maximum (1.0) on native Android/iOS,
 * and requests Web Screen Wake Lock to keep the display bright and awake.
 */
export async function enableMaxBrightness(): Promise<{ nativeApplied: boolean; wakeLockActive: boolean }> {
  let nativeApplied = false;
  let wakeLockActive = false;

  if (Capacitor.isNativePlatform()) {
    try {
      const current = await ScreenBrightness.getBrightness();
      if (savedBrightness === null && typeof current.brightness === 'number') {
        savedBrightness = current.brightness;
      }
      await ScreenBrightness.setBrightness({ brightness: 1.0 });
      nativeApplied = true;
    } catch {
      nativeApplied = false;
    }
  }

  if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
    try {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockActive = true;
    } catch {
      wakeLockActive = false;
    }
  }

  return { nativeApplied, wakeLockActive };
}

/**
 * Restores previous screen brightness on native platforms and releases Web Wake Lock.
 */
export async function restoreBrightness(): Promise<void> {
  if (Capacitor.isNativePlatform() && savedBrightness !== null) {
    try {
      await ScreenBrightness.setBrightness({ brightness: savedBrightness });
    } catch {
      // Ignore restore failure
    } finally {
      savedBrightness = null;
    }
  }

  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore release failure
    } finally {
      wakeLockSentinel = null;
    }
  }
}

/**
 * Reads text from the clipboard on native (Capacitor Clipboard) or Web Clipboard API.
 */
export async function readClipboardText(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const result = await Clipboard.read();
    return result.value ?? '';
  }
  if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    return navigator.clipboard.readText();
  }
  throw new Error('Clipboard API is not available in this browser context');
}
