// Native-shell helpers. The web build imports these too; every native
// call no-ops in a normal browser so the Vercel site stays unchanged.
import { Capacitor } from '@capacitor/core';

export const PRODUCTION_ORIGIN = 'https://mypioneerpen.vercel.app';

export function isNativeApp() {
  return Capacitor.isNativePlatform();
}

// API routes only. Bundled files such as /reviews.json stay relative so
// they load from the app package instead of the network.
export function apiUrl(path) {
  if (!isNativeApp()) return path;
  return PRODUCTION_ORIGIN + path;
}

export async function initNativeShell() {
  if (!isNativeApp()) return;

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    // Draw the parchment page under the status bar and let CSS safe-area
    // insets keep text clear of the notch and the home indicator.
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#F4EFE4' });
    }
  } catch (err) {
    console.warn('Status bar setup skipped:', err);
  }

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch (err) {
    console.warn('Splash screen hide skipped:', err);
  }
}

// Ask the system for the microphone before speech recognition starts.
// Returns false when the person denies the prompt. Browsers keep their
// own prompt inside the speech API, so this only runs in the native shell.
export async function prepareVoiceInput() {
  if (!isNativeApp()) return true;
  if (!navigator.mediaDevices?.getUserMedia) return true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}

export async function hapticLight() {
  if (!isNativeApp()) return;
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Haptics are optional. A missing vibrator should not block the tap.
  }
}

export async function hapticSuccess() {
  if (!isNativeApp()) return;
  try {
    const { Haptics, NotificationType } = await import('@capacitor/haptics');
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Ignore.
  }
}

function shareWasCancelled(err) {
  const message = String(err?.message || err || '');
  return /cancel|abort|dismiss/i.test(message);
}

// Write a PDF into the app cache and open the system share sheet
// (Save to Files, AirPrint, Mail, Messages, and so on).
export async function sharePdfFile({ filename, base64, title }) {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');

  await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Cache,
  });

  const { uri } = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache,
  });

  try {
    await Share.share({
      title,
      files: [uri],
      dialogTitle: title,
    });
  } catch (err) {
    if (shareWasCancelled(err)) return;
    throw err;
  }
}
