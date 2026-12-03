export function isMobileUserAgentOrPointer(
  userAgent: string,
  hasCoarsePointer: boolean,
): boolean {
  if (hasCoarsePointer) {
    return true;
  }
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return isMobileUserAgentOrPointer(navigator.userAgent || '', hasCoarsePointer);
}
