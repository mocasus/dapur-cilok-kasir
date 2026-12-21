import { APP_VERSION, APP_VERSION_CODE, GITHUB_REPO } from '../data/defaults';
import {
  downloadAndInstallNativeApk,
  getNativeAppInfo,
  isNativeAndroid,
  openExternalUrl,
  subscribeApkDownloadProgress
} from './nativePrint';

function parseSemver(v) {
  const parts = String(v || '')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export async function getInstalledVersion() {
  if (isNativeAndroid()) {
    const info = await getNativeAppInfo();
    if (info?.versionName) {
      return {
        versionName: info.versionName,
        versionCode: Number(info.versionCode) || APP_VERSION_CODE
      };
    }
  }
  return { versionName: APP_VERSION, versionCode: APP_VERSION_CODE };
}

export async function checkForApkUpdate() {
  const installed = await getInstalledVersion();
  const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/releases/tags/android-latest`;
  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`Tidak dapat memeriksa rilis (HTTP ${res.status}).`);
  }
  const data = await res.json();
  const body = String(data?.body || '');
  const markerMatch = body.match(/<!--\s*version:([\d.]+)\+(\d+)\s*-->/i);
  const titleMatch = String(data?.name || '').match(/v([\d.]+)/i);

  const remoteVersion = markerMatch?.[1] || titleMatch?.[1] || '';
  const remoteCode = markerMatch?.[2] ? Number(markerMatch[2]) : 0;

  const apkAsset = Array.isArray(data?.assets)
    ? data.assets.find((a) => String(a?.name || '').toLowerCase().endsWith('.apk'))
    : null;
  const downloadUrl =
    apkAsset?.browser_download_url ||
    data?.html_url ||
    `https://github.com/${GITHUB_REPO}/releases/tag/android-latest`;

  let hasUpdate = false;
  if (remoteCode > 0 && installed.versionCode > 0) {
    hasUpdate = remoteCode > installed.versionCode;
  } else if (remoteVersion) {
    hasUpdate = compareSemver(remoteVersion, installed.versionName) > 0;
  }

  return {
    installedVersion: installed.versionName,
    installedCode: installed.versionCode,
    remoteVersion: remoteVersion || data?.tag_name || 'terbaru',
    remoteCode,
    hasUpdate,
    downloadUrl,
    publishedAt: apkAsset?.updated_at || data?.published_at || '',
    sizeBytes: Number(apkAsset?.size) || 0,
    releaseName: data?.name || 'Kasir Dapur Cilok APK'
  };
}

export async function openApkDownload(url) {
  if (isNativeAndroid()) {
    await openExternalUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export { downloadAndInstallNativeApk, subscribeApkDownloadProgress };
