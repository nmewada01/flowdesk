export function getInitials(name: string | undefined): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function getAvatarColorIndex(name: string | null | undefined): number {
  let hash = 0;
  for (let index = 0; index < (name ?? '').length; index += 1) {
    hash = (hash * 31 + (name ?? '').charCodeAt(index)) | 0;
  }
  return Math.abs(hash) % 8;
}
