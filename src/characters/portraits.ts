/**
 * Brazilian Cordel / Xilogravura stylized SVG portraits (offline & instant)
 */
function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const WOODCUT_PORTRAITS: Record<string, string> = {
  lampiao: encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
      <rect width="200" height="220" fill="#1e150e"/>
      <rect x="8" y="8" width="184" height="204" fill="#ecd8ae" stroke="#1e150e" stroke-width="4"/>
      <!-- Sun rays woodcut -->
      <g stroke="#1e150e" stroke-width="2" opacity="0.22">
        <line x1="100" y1="90" x2="15" y2="20"/>
        <line x1="100" y1="90" x2="100" y2="12"/>
        <line x1="100" y1="90" x2="185" y2="20"/>
        <line x1="100" y1="90" x2="185" y2="95"/>
        <line x1="100" y1="90" x2="15" y2="95"/>
      </g>
      <!-- Shoulders & Gibão -->
      <path d="M25 212 L45 152 L100 142 L155 152 L175 212 Z" fill="#1e150e"/>
      <!-- Crossed Bandoliers -->
      <path d="M55 152 L135 212 M145 152 L65 212" stroke="#ecd8ae" stroke-width="7"/>
      <path d="M55 152 L135 212 M145 152 L65 212" stroke="#9c381f" stroke-width="2" stroke-dasharray="6 5"/>
      <!-- Scarf -->
      <path d="M74 140 L100 164 L126 140 Z" fill="#9c381f" stroke="#1e150e" stroke-width="3"/>
      <!-- Face -->
      <path d="M72 86 L128 86 L123 134 L100 146 L77 134 Z" fill="#ecd8ae" stroke="#1e150e" stroke-width="4"/>
      <!-- Round Glasses (Lampião iconic) -->
      <circle cx="87" cy="108" r="10" fill="none" stroke="#1e150e" stroke-width="3.5"/>
      <circle cx="113" cy="108" r="10" fill="none" stroke="#1e150e" stroke-width="3.5"/>
      <line x1="97" y1="108" x2="103" y2="108" stroke="#1e150e" stroke-width="3"/>
      <circle cx="87" cy="108" r="2.5" fill="#1e150e"/>
      <circle cx="113" cy="108" r="2.5" fill="#1e150e"/>
      <!-- Stern mouth & nose -->
      <path d="M100 110 L98 122 L103 122" fill="none" stroke="#1e150e" stroke-width="2.5"/>
      <path d="M89 130 Q100 127 111 130" fill="none" stroke="#1e150e" stroke-width="3"/>
      <!-- Iconic Half-Moon Cangaceiro Hat -->
      <path d="M38 86 Q100 32 162 86 L146 92 Q100 74 54 92 Z" fill="#1e150e"/>
      <path d="M64 62 Q100 34 136 62 L132 74 Q100 58 68 74 Z" fill="#9c381f" stroke="#1e150e" stroke-width="2.5"/>
      <!-- Three woodcut stars on hat -->
      <polygon points="100,45 103,52 110,52 104,56 106,63 100,59 94,63 96,56 90,52 97,52" fill="#ecd8ae"/>
      <circle cx="76" cy="66" r="4" fill="#ecd8ae"/>
      <circle cx="124" cy="66" r="4" fill="#ecd8ae"/>
    </svg>
  `),
  massilon: encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
      <rect width="200" height="220" fill="#1e150e"/>
      <rect x="8" y="8" width="184" height="204" fill="#e6cfa0" stroke="#1e150e" stroke-width="4"/>
      <!-- Mandacaru silhouette in background -->
      <path d="M160 170 L160 70 M160 110 L176 110 L176 82 M160 124 L146 124 L146 96" stroke="#1e150e" stroke-width="6" fill="none" opacity="0.25"/>
      <!-- Body -->
      <path d="M28 212 L48 152 L100 142 L152 152 L172 212 Z" fill="#1e150e"/>
      <path d="M58 152 L142 212" stroke="#e6cfa0" stroke-width="8"/>
      <path d="M76 140 L100 162 L124 140 Z" fill="#c99438" stroke="#1e150e" stroke-width="3"/>
      <!-- Head -->
      <path d="M72 86 L128 86 L124 135 L100 146 L76 135 Z" fill="#e6cfa0" stroke="#1e150e" stroke-width="4"/>
      <path d="M80 105 L94 107 M106 107 L120 105" stroke="#1e150e" stroke-width="3.5"/>
      <circle cx="87" cy="112" r="3" fill="#1e150e"/>
      <circle cx="113" cy="112" r="3" fill="#1e150e"/>
      <path d="M88 128 Q100 133 112 128" fill="none" stroke="#1e150e" stroke-width="3"/>
      <!-- Hat -->
      <path d="M40 88 Q100 38 160 88 L142 92 Q100 76 58 92 Z" fill="#1e150e"/>
      <circle cx="100" cy="62" r="6" fill="#e6cfa0"/>
      <circle cx="80" cy="70" r="3.5" fill="#e6cfa0"/>
      <circle cx="120" cy="70" r="3.5" fill="#e6cfa0"/>
    </svg>
  `),
  sabino: encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
      <rect width="200" height="220" fill="#1e150e"/>
      <rect x="8" y="8" width="184" height="204" fill="#ead5a8" stroke="#1e150e" stroke-width="4"/>
      <!-- Rifle diagonal behind -->
      <line x1="32" y1="195" x2="165" y2="36" stroke="#1e150e" stroke-width="7"/>
      <!-- Body -->
      <path d="M26 212 L46 150 L100 140 L154 150 L174 212 Z" fill="#1e150e"/>
      <path d="M52 150 L132 212 M148 150 L68 212" stroke="#ead5a8" stroke-width="6"/>
      <path d="M74 138 L100 162 L126 138 Z" fill="#3a5e4b" stroke="#1e150e" stroke-width="3"/>
      <!-- Head with mustache -->
      <path d="M72 84 L128 84 L124 134 L100 144 L76 134 Z" fill="#ead5a8" stroke="#1e150e" stroke-width="4"/>
      <circle cx="87" cy="108" r="3" fill="#1e150e"/>
      <circle cx="113" cy="108" r="3" fill="#1e150e"/>
      <path d="M84 126 Q100 118 116 126" fill="none" stroke="#1e150e" stroke-width="5"/>
      <!-- Hat -->
      <path d="M36 86 Q100 36 164 86 L146 92 Q100 76 54 92 Z" fill="#1e150e"/>
      <polygon points="100,48 104,58 114,58 106,64 109,74 100,68 91,74 94,64 86,58 96,58" fill="#ead5a8"/>
    </svg>
  `),
  defensor: encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
      <rect width="200" height="220" fill="#1e150e"/>
      <rect x="8" y="8" width="184" height="204" fill="#e8dcc0" stroke="#1e150e" stroke-width="4"/>
      <!-- Igreja de São Vicente Tower Silhouette -->
      <rect x="74" y="54" width="52" height="100" fill="#1e150e"/>
      <polygon points="70,56 100,22 130,56" fill="#9c381f" stroke="#1e150e" stroke-width="3"/>
      <line x1="100" y1="10" x2="100" y2="26" stroke="#1e150e" stroke-width="3.5"/>
      <line x1="93" y1="16" x2="107" y2="16" stroke="#1e150e" stroke-width="3.5"/>
      <!-- Belfry window -->
      <rect x="90" y="68" width="20" height="26" rx="8" fill="#e8dcc0"/>
      <!-- Sandbag trench in foreground -->
      <rect x="14" y="152" width="172" height="60" fill="#1e150e"/>
      <g fill="#e8dcc0" stroke="#1e150e" stroke-width="2">
        <rect x="20" y="156" width="38" height="16" rx="4"/>
        <rect x="62" y="156" width="38" height="16" rx="4"/>
        <rect x="104" y="156" width="38" height="16" rx="4"/>
        <rect x="146" y="156" width="36" height="16" rx="4"/>
        <rect x="34" y="176" width="42" height="16" rx="4"/>
        <rect x="80" y="176" width="42" height="16" rx="4"/>
        <rect x="126" y="176" width="42" height="16" rx="4"/>
      </g>
      <!-- Rifles poking out -->
      <line x1="48" y1="156" x2="26" y2="126" stroke="#1e150e" stroke-width="4"/>
      <line x1="152" y1="156" x2="174" y2="126" stroke="#1e150e" stroke-width="4"/>
    </svg>
  `),
  coiteiro: encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
      <rect width="200" height="220" fill="#1e150e"/>
      <rect x="8" y="8" width="184" height="204" fill="#ebd9b0" stroke="#1e150e" stroke-width="4"/>
      <!-- Water waves at bottom -->
      <path d="M12 184 Q50 172 100 184 T188 184 L188 210 L12 210 Z" fill="#4a5938" opacity="0.35"/>
      <!-- Body -->
      <path d="M32 212 L52 152 L100 144 L148 152 L168 212 Z" fill="#1e150e"/>
      <!-- Head -->
      <path d="M74 90 L126 90 L122 136 L100 146 L78 136 Z" fill="#ebd9b0" stroke="#1e150e" stroke-width="4"/>
      <circle cx="88" cy="112" r="3" fill="#1e150e"/>
      <circle cx="112" cy="112" r="3" fill="#1e150e"/>
      <path d="M90 128 Q100 126 110 128" fill="none" stroke="#1e150e" stroke-width="3"/>
      <!-- Straw hat -->
      <ellipse cx="100" cy="88" rx="64" ry="12" fill="#1e150e"/>
      <path d="M64 84 Q100 44 136 84 Z" fill="#c99438" stroke="#1e150e" stroke-width="3.5"/>
    </svg>
  `)
};

export function getPortraitUrl(id: string): string {
  return WOODCUT_PORTRAITS[id] ?? WOODCUT_PORTRAITS.lampiao;
}
