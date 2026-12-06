import { useState } from 'react';
import type { Team } from '../types';
import { sportColor } from './sport';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /[A-Za-zÀ-ÿ0-9]/.test(w[0] ?? ''))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

export function TeamLogo({ team, size = 28 }: { team: Team; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (team.logo && !broken)
    return (
      <img
        src={team.logo}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="shrink-0 object-contain"
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full text-[10px] font-bold text-white"
      style={{ width: size, height: size, background: sportColor[team.sport] }}
    >
      {initials(team.name)}
    </span>
  );
}
