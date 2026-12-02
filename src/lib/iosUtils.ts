// Arquivo: src/lib/iosUtils.ts
// Utilitários centralizados para compatibilidade e ergonomia no iOS (Safari, PWA Standalone e WKWebView)

/**
 * Detecta dispositivos iOS / iPadOS (incluindo iPads com desktop user-agent via MacIntel + touch).
 */
export function isIOSDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIPadOS = platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
  return isAppleMobile || isIPadOS;
}

/**
 * Identifica se a rota atual corresponde a uma arena de partida ao vivo
 * (onde MobileHeader e BottomNav ficam ocultos para liberar a tela inteira).
 */
export function isLiveMatchPath(pathname: string): boolean {
  return (
    /^\/(rachoes|campeonatos)\/[^/]+\/(rodadas\/[^/]+\/)?partidas(\/|$)/.test(pathname) ||
    /^\/ligas\/[^/]+\/rodadas\/[^/]+\/partidas(\/|$)/.test(pathname) ||
    /^\/campeonatos\/[^/]+\/partida\/[^/]+(\/|$)/.test(pathname)
  );
}

/**
 * Copia texto com suporte seguro ao iOS Safari (inclui fallback com textarea quando
 * navigator.clipboard falha em contextos assíncronos ou sem HTTPS local).
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Segue para fallback compatível com Safari/iOS WebKit
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (savedRange && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }

    return ok;
  } catch {
    return false;
  }
}
