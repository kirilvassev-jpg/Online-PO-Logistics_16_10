interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  size?: 'sm' | 'md';
}

export function UserAvatar({ name, email, size = 'md' }: UserAvatarProps) {
  const source = name || email || '?';
  const parts = source.replace('@', ' ').trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : source.slice(0, 2).toUpperCase();

  const sizeClass = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-9 h-9 text-sm';

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold flex-shrink-0 select-none`}
      style={{ background: 'linear-gradient(135deg, #2196F3 0%, #1A3C6E 100%)', color: '#fff' }}
      title={name || email || ''}
    >
      {initials}
    </div>
  );
}
