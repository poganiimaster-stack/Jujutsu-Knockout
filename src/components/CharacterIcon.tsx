import type { CharacterId } from '../game/types';

interface CharacterIconProps {
  character: CharacterId;
  size?: number;
  className?: string;
  dimmed?: boolean;
}

/**
 * Iconic item emblem representing each character:
 * - Gojo: Six Eyes
 * - Sukuna: Cursed Finger
 * - Yuji: Black Flash Fist
 * - Megumi: Divine Dog (Ten Shadows)
 * - Todo: Boogie Woogie Clap
 * - Nanami: 7:3 Blunt Cleaver
 * - Maki: Split Soul / Playful Cloud
 * - Yuta: Promise Ring (Rika)
 */
export function CharacterIcon({ character, size = 24, className = '', dimmed = false }: CharacterIconProps) {
  const opacity = dimmed ? 0.28 : 1;

  if (character === 'gojo') {
    // Gojo: Six Eyes (luminous crystalline blue iris with crisp sky rings)
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Gojo Six Eyes icon"
      >
        <path
          d="M2.5 16C6.2 9.2 10.9 6.2 16 6.2C21.1 6.2 25.8 9.2 29.5 16C25.8 22.8 21.1 25.8 16 25.8C10.9 25.8 6.2 22.8 2.5 16Z"
          fill="#0c192c"
          stroke="#e0f2fe"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="7.2" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.4" />
        <circle cx="16" cy="16" r="4.6" fill="#38bdf8" />
        <circle cx="16" cy="16" r="2.2" fill="#082f49" />
        <circle cx="18.6" cy="13.5" r="1.4" fill="#ffffff" />
        <circle cx="13.6" cy="18.2" r="0.9" fill="#e0f2fe" />
      </svg>
    );
  }

  if (character === 'sukuna') {
    // Sukuna: Cursed Finger relic
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Sukuna Finger icon"
      >
        <g transform="rotate(-32 16 16)">
          {/* Finger bone/flesh silhouette */}
          <path
            d="M12.5 27C12.2 22 12 13 12.6 8.2C13 5.2 14.5 3.6 16.4 3.6C18.3 3.6 19.6 5.2 19.9 8.4C20.4 13.4 20.1 22 19.6 27C18.2 28.2 14 28.2 12.5 27Z"
            fill="#991b1b"
            stroke="#f8fafc"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Knuckle ridges */}
          <path d="M13 14.5H19.4" stroke="#fecaca" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12.9 21.2H19.5" stroke="#fecaca" strokeWidth="1.4" strokeLinecap="round" />
          {/* Sharp black claw nail */}
          <path
            d="M14 7.6C14 4.8 15.2 2.4 16.4 1.6C17.6 2.4 18.6 4.8 18.6 7.6C17.1 8.5 15.4 8.5 14 7.6Z"
            fill="#09090b"
            stroke="#ffffff"
            strokeWidth="1.3"
          />
          {/* Sealing wrap highlight */}
          <path d="M12.2 24.4L20.1 23.2" stroke="#fde68a" strokeWidth="2.1" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (character === 'yuji') {
    // Yuji: Black Flash Fist
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Yuji Black Flash Fist icon"
      >
        {/* Jagged Black Flash spark behind fist */}
        <path
          d="M16 1.5L19.2 8.2L26.5 4.8L23 11.8L30.5 14.5L23.2 18.6L26 26L18.6 22.8L15.6 30.2L12.6 22.8L5.2 26L8.2 18.5L1.5 14.8L8.6 11.6L5.4 4.8L12.6 8.2L16 1.5Z"
          fill="#09090b"
          stroke="#ef4444"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Stylised clenched fist */}
        <rect x="9.5" y="10.5" width="13" height="10.5" rx="3" fill="#f87171" stroke="#09090b" strokeWidth="1.6" />
        <path d="M12.8 10.5V16M16 10.5V16M19.2 10.5V16" stroke="#09090b" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M10 17.5H17.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (character === 'nobara') {
    // Nobara: Hammer & Glowing Cursed Nail / Straw Doll emblem
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Nobara Hammer and Nail icon"
      >
        {/* Glowing rose aura */}
        <circle cx="16" cy="16" r="12" fill="rgba(244, 114, 182, 0.14)" />
        {/* Hammer handle */}
        <path d="M9 26L21 10" stroke="#a16207" strokeWidth="3.2" strokeLinecap="round" />
        {/* Steel hammer head */}
        <path
          d="M15.5 7.5L23.5 13.5L26 10.2L18 4.2L15.5 7.5Z"
          fill="#cbd5e1"
          stroke="#0f172a"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        {/* Glowing pink-magenta cursed nail */}
        <path d="M7.5 11.5L18.5 21.5" stroke="#f472b6" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M7.5 11.5L18.5 21.5" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" />
        <circle cx="7" cy="11" r="2.2" fill="#f9a8d4" stroke="#831843" strokeWidth="1.2" />
      </svg>
    );
  }

  if (character === 'mahito') {
    // Mahito: Stitched Soul Hand emblem
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Mahito Stitched Soul icon"
      >
        <circle cx="16" cy="16" r="12.5" fill="#0f172a" stroke="#67e8f9" strokeWidth="2" />
        <path d="M8 19C11 12 21 12 24 19C20.5 23.5 11.5 23.5 8 19Z" fill="#cbd5e1" stroke="#020617" strokeWidth="1.5" />
        <path d="M9 14L23 19.5" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12.5 13.5L11.5 17.5M16 14.5L15 18.8M19.5 16L18.5 20" stroke="#0891b2" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="11.5" r="2.1" fill="#67e8f9" />
      </svg>
    );
  }

  if (character === 'jogo') {
    // Jogo: Volcano Flame emblem
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Jogo Volcano Flame icon"
      >
        <path
          d="M16 3C13.5 7.5 11 9.5 11 13.5C11 16 13.2 17.5 16 17.5C18.8 17.5 21 16 21 13.5C21 9.5 18.5 7.5 16 3Z"
          fill="#f97316"
          stroke="#fef08a"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M4.5 27L10.5 15.5H21.5L27.5 27H4.5Z"
          fill="#292524"
          stroke="#fb923c"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="21.5" r="3" fill="#facc15" stroke="#0c0a09" strokeWidth="1.4" />
        <circle cx="16.6" cy="21.5" r="1.2" fill="#0c0a09" />
      </svg>
    );
  }

  if (character === 'hanami') {
    // Hanami: Cursed Blossom & Antlers emblem
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Hanami Blossom Antler icon"
      >
        <path d="M9 12L4 5M9 12L10 6M23 12L28 5M23 12L22 6" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="16" cy="18" r="9.5" fill="#14532d" stroke="#4ade80" strokeWidth="2" />
        <circle cx="16" cy="13.5" r="2.6" fill="#bbf7d0" />
        <circle cx="16" cy="22.5" r="2.6" fill="#bbf7d0" />
        <circle cx="11.5" cy="18" r="2.6" fill="#bbf7d0" />
        <circle cx="20.5" cy="18" r="2.6" fill="#bbf7d0" />
        <circle cx="16" cy="18" r="2.5" fill="#facc15" />
      </svg>
    );
  }

  if (character === 'dagon') {
    // Dagon: Crimson Tidal Fin / Wave emblem
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Dagon Tidal Wave icon"
      >
        <circle cx="16" cy="16" r="12.5" fill="#082f49" stroke="#38bdf8" strokeWidth="2" />
        <path
          d="M6 20C8.5 11.5 16.5 8 22 12.5C19 13.5 17.5 16 19 18.5C20.5 20.5 24 20.5 26 19C23.5 24 12 25.5 6 20Z"
          fill="#38bdf8"
          stroke="#e0f2fe"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="13.5" cy="14" r="2.4" fill="#ef4444" stroke="#082f49" strokeWidth="1" />
        <circle cx="14" cy="14" r="1" fill="#fef08a" />
      </svg>
    );
  }

  if (character === 'todo') {
    // Todo: Boogie Woogie Clapping Hands with cyan swap spark
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Todo Boogie Woogie icon"
      >
        <circle cx="16" cy="16" r="12.5" fill="#083344" stroke="#22d3ee" strokeWidth="2" />
        {/* Radiating clap lines */}
        <path d="M16 4V8M8 7L10.5 10M24 7L21.5 10" stroke="#cffafe" strokeWidth="1.8" strokeLinecap="round" />
        {/* Left & right angled hands clapping */}
        <path
          d="M9 22L14 11L16 14L13.5 23.5L9 22Z"
          fill="#fcd5b5"
          stroke="#0f172a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M23 22L18 11L16 14L18.5 23.5L23 22Z"
          fill="#f5c09b"
          stroke="#0f172a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="13.5" r="2.6" fill="#22d3ee" />
        <circle cx="16" cy="13.5" r="1.2" fill="#ffffff" />
      </svg>
    );
  }

  if (character === 'nanami') {
    // Nanami: Wrapped Blunt Cleaver with 7:3 golden ratio line
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Nanami 7:3 Cleaver icon"
      >
        <g transform="rotate(-35 16 16)">
          {/* Wrapped blade */}
          <rect x="4" y="10" width="18" height="10" rx="2" fill="#fef3c7" stroke="#0c0a09" strokeWidth="1.7" />
          {/* Cloth wrap stripes */}
          <path d="M8 10V20M12 10V20M16 10V20" stroke="#78350f" strokeWidth="1.4" />
          {/* Golden 7:3 glowing split line */}
          <path d="M16 7V23" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
          {/* Handle */}
          <rect x="22" y="13" width="7" height="4" rx="1" fill="#1c1917" stroke="#facc15" strokeWidth="1.1" />
        </g>
        <circle cx="18" cy="12" r="2.2" fill="#facc15" />
      </svg>
    );
  }

  if (character === 'maki') {
    // Maki: Emerald cursed spear / Split Soul Katana cross
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Maki Cursed Tool icon"
      >
        <circle cx="16" cy="16" r="12.5" fill="#052e16" stroke="#34d399" strokeWidth="2" />
        {/* Blade shaft */}
        <path d="M6 25L22 9" stroke="#d1fae5" strokeWidth="3" strokeLinecap="round" />
        {/* Curved spear tip */}
        <path
          d="M19 12L26 5L24 14L19 12Z"
          fill="#34d399"
          stroke="#ecfdf5"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Tsuba / crimson band */}
        <path d="M10.5 16.5L15.5 21.5" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (character === 'yuta') {
    // Yuta: Promise Ring with spectral Rika aura
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        style={{ opacity }}
        aria-label="Yuta Promise Ring icon"
      >
        <circle cx="16" cy="16" r="12.5" fill="#2e1065" stroke="#e879f9" strokeWidth="2" />
        {/* Spectral Rika glow */}
        <circle cx="16" cy="16.5" r="7.5" fill="rgba(232, 121, 249, 0.25)" />
        {/* Silver promise ring */}
        <circle cx="16" cy="17.5" r="6.8" stroke="#f8fafc" strokeWidth="2.8" />
        <circle cx="16" cy="17.5" r="6.8" stroke="#c084fc" strokeWidth="1" />
        {/* Radiant gem spark */}
        <path d="M16 5.5L17.8 9.2L21.5 10.5L17.8 11.8L16 15.5L14.2 11.8L10.5 10.5L14.2 9.2L16 5.5Z" fill="#f0abfc" stroke="#ffffff" strokeWidth="1" />
      </svg>
    );
  }

  // Megumi: Divine Dog (Ten Shadows wolf emblem)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ opacity }}
      aria-label="Megumi Divine Dog icon"
    >
      <path
        d="M6.5 14.5L8.2 3.5L14 9.5H18L23.8 3.5L25.5 14.5L22.5 23.5L16 28.5L9.5 23.5L6.5 14.5Z"
        fill="#0f172a"
        stroke="#5eead4"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Inner shadow crest */}
      <path d="M16 10L19 16L16 21L13 16L16 10Z" fill="#1e293b" stroke="#99f6e4" strokeWidth="1" />
      {/* Gleaming wolf eyes */}
      <path d="M10.5 15.5L14 17L10.8 18Z" fill="#5eead4" />
      <path d="M21.5 15.5L18 17L21.2 18Z" fill="#5eead4" />
      <path d="M14.5 23H17.5L16 25L14.5 23Z" fill="#e2e8f0" />
    </svg>
  );
}

export const CHARACTER_ICON_NAMES: Record<CharacterId, string> = {
  gojo: 'Six Eyes',
  sukuna: 'Cursed Finger',
  yuji: 'Black Flash Fist',
  megumi: 'Divine Dog',
  nobara: 'Hammer & Nails',
  mahito: 'Stitched Soul',
  jogo: 'Volcano Flame',
  hanami: 'Cursed Blossom',
  dagon: 'Tidal Crest',
  todo: 'Boogie Woogie',
  nanami: '7:3 Cleaver',
  maki: 'Split Soul',
  yuta: 'Promise Ring',
};
