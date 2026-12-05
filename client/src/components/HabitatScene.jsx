// Pixel-art habitats drawn as SVG rects (192x108 grid), inspired by docs/design references.
// `species` picks the home: blob = underwater lagoon, cat = flower meadow, frog = mushroom forest,
// ghost = moonlit wasteland. No species = the default pond clearing.
// Children are rendered on the grass as the focal subject; `overlay` renders centred text/cards.

function pixEllipse(cx, cy, rx, ry, fill, key) {
  const rects = [];
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.0001)));
    if (half > 0) rects.push(<rect key={dy} x={cx - half} y={cy + dy} width={half * 2} height="1" fill={fill} />);
  }
  return <g key={key}>{rects}</g>;
}

// Deterministic scatter so the scene never reshuffles between renders.
function scatter(count, seed, x0, x1, y0, y1) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  return Array.from({ length: count }, () => [
    Math.floor(x0 + rnd() * (x1 - x0)),
    Math.floor(y0 + rnd() * (y1 - y0))
  ]);
}

const TUFTS = scatter(46, 7, 0, 190, 74, 106);
const LIGHT = scatter(30, 21, 0, 188, 72, 106);
const FLOWERS = scatter(9, 3, 4, 186, 78, 104);
const SPARKLES = scatter(10, 11, 6, 186, 58, 70);

const PondScene = (
  <svg viewBox="0 0 192 108" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="192" height="108" fill="#55c5d9" />
    <rect width="192" height="26" fill="#62cddf" />

    <g className="cloud-drift">
      {pixEllipse(38, 14, 16, 3, '#a6e6e9', 'c1')}
      {pixEllipse(48, 11, 10, 3, '#d8f6f6', 'c2')}
      {pixEllipse(128, 24, 14, 3, '#a6e6e9', 'c3')}
    </g>
    <g className="cloud-drift cloud-drift--slow">
      {pixEllipse(100, 8, 12, 3, '#d8f6f6', 'c4')}
      {pixEllipse(166, 12, 10, 2, '#a6e6e9', 'c5')}
    </g>

    {/* distant tree line */}
    {pixEllipse(20, 56, 26, 10, '#3f9a7c', 'h1')}
    {pixEllipse(72, 54, 30, 12, '#3a8a76', 'h2')}
    {pixEllipse(122, 56, 28, 10, '#3f9a7c', 'h3')}
    {pixEllipse(176, 54, 26, 12, '#3a8a76', 'h4')}

    {/* left trunks and vines */}
    <rect x="12" y="0" width="10" height="58" fill="#8a5a44" />
    <rect x="12" y="0" width="3" height="58" fill="#a26e54" />
    <rect x="20" y="0" width="2" height="58" fill="#6e4636" />
    <rect x="30" y="0" width="12" height="52" fill="#8a5a44" />
    <rect x="30" y="0" width="3" height="52" fill="#a26e54" />
    <rect x="40" y="0" width="2" height="52" fill="#6e4636" />
    {[8, 22, 36, 48].map(y => <rect key={y} x="10" y={y} width="2" height="10" fill="#3a7a48" />)}
    {[6, 18, 30, 42].map(y => <rect key={y} x="42" y={y} width="2" height="9" fill="#3a7a48" />)}
    <rect x="8" y="54" width="18" height="4" fill="#8a5a44" />
    <rect x="28" y="50" width="18" height="4" fill="#8a5a44" />

    {/* right big tree */}
    <rect x="148" y="42" width="14" height="22" fill="#8a5a44" />
    <rect x="148" y="42" width="3" height="22" fill="#a26e54" />
    <rect x="160" y="42" width="2" height="22" fill="#6e4636" />
    {pixEllipse(150, 28, 30, 18, '#3a8550', 'k1')}
    {pixEllipse(168, 22, 20, 14, '#4e9866', 'k2')}
    {pixEllipse(140, 22, 16, 10, '#4e9866', 'k3')}
    {pixEllipse(134, 18, 6, 3, '#78bb7c', 'k4')}
    {pixEllipse(162, 14, 7, 3, '#78bb7c', 'k5')}
    {pixEllipse(152, 30, 8, 3, '#2f7442', 'k6')}

    {/* pond */}
    <rect x="0" y="56" width="192" height="18" fill="#258f9c" />
    <rect x="0" y="56" width="192" height="3" fill="#1d7a86" />
    {pixEllipse(60, 64, 6, 1, '#6a9a4a', 'p1')}
    {pixEllipse(80, 67, 5, 1, '#6a9a4a', 'p2')}
    {pixEllipse(118, 63, 5, 1, '#6a9a4a', 'p3')}
    {pixEllipse(138, 68, 6, 1, '#6a9a4a', 'p4')}
    <g className="water-shimmer">
      {SPARKLES.map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height="1" fill="#8be0e8" />)}
    </g>

    {/* left rock + cattails */}
    {pixEllipse(14, 66, 12, 5, '#8c9296', 'r1')}
    {pixEllipse(12, 64, 8, 2, '#a9aeb0', 'r2')}
    {[22, 28].map((x, i) => (
      <g key={x}>
        <rect x={x} y={52 + i * 3} width="1" height="22" fill="#4e9866" />
        <rect x={x - 1} y={50 + i * 3} width="3" height="6" fill="#c17a34" />
      </g>
    ))}

    {/* grass */}
    <rect x="0" y="72" width="192" height="36" fill="#b8d66e" />
    <rect x="0" y="72" width="192" height="1" fill="#9cc05a" />
    {LIGHT.map(([x, y], i) => <rect key={`l${i}`} x={x} y={y} width="4" height="1" fill="#d5e88b" />)}
    {TUFTS.map(([x, y], i) => <rect key={`t${i}`} x={x} y={y} width="1" height="2" fill={i % 3 ? '#8fb852' : '#e2d37a'} />)}
    {FLOWERS.map(([x, y], i) => (
      <g key={`f${i}`}>
        <rect x={x} y={y} width="2" height="2" fill={i % 2 ? '#f29bb8' : '#fffbe0'} />
        <rect x={x} y={y + 2} width="1" height="2" fill="#4e9866" />
      </g>
    ))}
  </svg>
);


// ---------- Shared pixel helpers for the species habitats ----------
function pixDome(cx, cy, rx, ry, fill, key) {
  const rects = [];
  for (let dy = -ry; dy <= 0; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.0001)));
    if (half > 0) rects.push(<rect key={dy} x={cx - half} y={cy + dy} width={half * 2} height="1" fill={fill} />);
  }
  return <g key={key}>{rects}</g>;
}

function mountain(cx, baseY, h, fill, cap, key) {
  const rects = [];
  for (let r = 0; r <= h; r++) {
    const w = 2 * Math.round(r * 0.9) + 2;
    rects.push(<rect key={r} x={cx - w / 2} y={baseY - h + r} width={w} height="1" fill={r < h * 0.22 ? cap : fill} />);
  }
  return <g key={key}>{rects}</g>;
}

function seaweed(x, baseY, h, fill, key) {
  const segs = [];
  for (let i = 0; i < h; i += 3) {
    segs.push(<rect key={i} x={x + (Math.floor(i / 3) % 2)} y={baseY - i - 3} width="2" height="3" fill={fill} />);
  }
  return <g key={key}>{segs}</g>;
}

function mushroom(cx, baseY, rx, ry, stemH, cap, spot, key) {
  const stemW = Math.max(4, 2 * Math.round(rx / 5));
  const capY = baseY - stemH;
  return (
    <g key={key}>
      <rect x={cx - stemW / 2} y={capY} width={stemW} height={stemH} fill="#f1e4c4" />
      <rect x={cx + stemW / 2 - 1} y={capY} width="1" height={stemH} fill="#d6c598" />
      {pixDome(cx, capY, rx, ry, cap, 'cap')}
      <rect x={cx - rx} y={capY} width={rx * 2} height="2" fill="#c9b88c" />
      <rect x={cx - Math.round(rx * 0.55)} y={capY - Math.round(ry * 0.55)} width="3" height="2" fill={spot} />
      <rect x={cx + Math.round(rx * 0.25)} y={capY - Math.round(ry * 0.75)} width="4" height="2" fill={spot} />
      <rect x={cx + Math.round(rx * 0.5)} y={capY - Math.round(ry * 0.3)} width="2" height="2" fill={spot} />
      <rect x={cx - Math.round(rx * 0.1)} y={capY - Math.round(ry * 0.35)} width="2" height="2" fill={spot} />
    </g>
  );
}

// ---------- Blob: underwater lagoon ----------
const BUBBLES = scatter(9, 5, 8, 184, 30, 70);
const SAND_LIGHT = scatter(26, 31, 0, 188, 74, 106);
const SAND_DARK = scatter(24, 41, 0, 188, 74, 106);

const LagoonScene = (
  <svg viewBox="0 0 192 108" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="192" height="108" fill="#1d6a94" />
    <rect width="192" height="20" fill="#3fb0cf" />
    <rect y="20" width="192" height="22" fill="#2f9ac0" />
    <rect y="42" width="192" height="18" fill="#2486b0" />
    <rect y="60" width="192" height="14" fill="#1d6a94" />
    <rect width="192" height="3" fill="#a8eaf2" />
    <g className="water-shimmer">
      <polygon points="24,0 40,0 78,74 52,74" fill="rgba(255,255,255,0.09)" />
      <polygon points="96,0 108,0 138,74 118,74" fill="rgba(255,255,255,0.07)" />
      <polygon points="150,0 160,0 186,74 170,74" fill="rgba(255,255,255,0.06)" />
    </g>
    {pixEllipse(30, 70, 26, 9, '#1a5e86', 'rk1')}
    {pixEllipse(100, 72, 34, 8, '#1a5e86', 'rk2')}
    {pixEllipse(170, 70, 28, 10, '#1a5e86', 'rk3')}
    <g className="cloud-drift">
      <rect x="60" y="30" width="6" height="2" fill="#f29bb8" />
      <rect x="66" y="29" width="2" height="4" fill="#f29bb8" />
      <rect x="62" y="31" width="1" height="1" fill="#293b36" />
    </g>
    <g className="cloud-drift cloud-drift--slow">
      <rect x="140" y="46" width="5" height="2" fill="#f2cb55" />
      <rect x="145" y="45" width="2" height="4" fill="#f2cb55" />
      <rect x="142" y="47" width="1" height="1" fill="#293b36" />
    </g>
    {seaweed(10, 76, 30, '#3c9a6a', 's1')}
    {seaweed(18, 78, 22, '#4fb07a', 's2')}
    {seaweed(168, 76, 34, '#3c9a6a', 's3')}
    {seaweed(178, 78, 24, '#4fb07a', 's4')}
    {seaweed(100, 74, 16, '#3c9a6a', 's5')}
    {/* coral */}
    <g>
      <rect x="130" y="62" width="3" height="12" fill="#e0607e" />
      <rect x="125" y="64" width="3" height="3" fill="#e0607e" />
      <rect x="135" y="60" width="3" height="3" fill="#e0607e" />
      <rect x="127" y="66" width="3" height="8" fill="#e0607e" />
      <rect x="44" y="64" width="3" height="10" fill="#f2a04a" />
      <rect x="40" y="66" width="3" height="3" fill="#f2a04a" />
      <rect x="48" y="62" width="3" height="3" fill="#f2a04a" />
    </g>
    {BUBBLES.map(([x, y], i) => (
      <rect key={i} className="bubble" style={{ animationDelay: `${(i * 0.9) % 6}s` }} x={x} y={y} width="2" height="2" fill="#c8f4f8" />
    ))}
    {/* sand */}
    <rect y="72" width="192" height="36" fill="#e8d79a" />
    <rect y="72" width="192" height="1" fill="#cdb97a" />
    {SAND_LIGHT.map(([x, y], i) => <rect key={`a${i}`} x={x} y={y} width="4" height="1" fill="#f4e8b4" />)}
    {SAND_DARK.map(([x, y], i) => <rect key={`b${i}`} x={x} y={y} width="2" height="1" fill="#cdb97a" />)}
    <rect x="150" y="90" width="5" height="3" fill="#f6dccb" />
    <rect x="151" y="89" width="3" height="1" fill="#f6dccb" />
    <rect x="30" y="96" width="4" height="2" fill="#f2a0b8" />
  </svg>
);

// ---------- Cat: flower meadow ----------
const MEADOW_FLOWERS = scatter(26, 17, 2, 188, 76, 105);
const MEADOW_TUFTS = scatter(40, 27, 0, 190, 74, 106);
const FLOWER_COLORS = ['#f29bb8', '#fffbe0', '#f2cb55', '#b896e0'];

const MeadowScene = (
  <svg viewBox="0 0 192 108" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="192" height="108" fill="#7fd3ef" />
    <rect width="192" height="22" fill="#6cc8ea" />
    <g className="cloud-drift">
      {pixEllipse(36, 18, 18, 4, '#ffffff', 'c1')}
      {pixEllipse(48, 14, 11, 4, '#ffffff', 'c2')}
      {pixEllipse(130, 28, 16, 3, '#ffffff', 'c3')}
    </g>
    <g className="cloud-drift cloud-drift--slow">
      {pixEllipse(96, 10, 12, 3, '#e8f8fc', 'c4')}
      {pixEllipse(170, 16, 12, 3, '#ffffff', 'c5')}
    </g>
    {mountain(44, 62, 34, '#8fb7dd', '#ffffff', 'm1')}
    {mountain(110, 62, 42, '#7ea6d2', '#ffffff', 'm2')}
    {mountain(168, 62, 30, '#8fb7dd', '#ffffff', 'm3')}
    {pixEllipse(30, 74, 50, 14, '#8fcf6a', 'h1')}
    {pixEllipse(120, 76, 70, 14, '#7fc35e', 'h2')}
    {pixEllipse(190, 74, 40, 12, '#8fcf6a', 'h3')}
    {/* small tree */}
    <rect x="170" y="52" width="4" height="16" fill="#8a5a44" />
    {pixEllipse(172, 48, 11, 8, '#4e9866', 't1')}
    {pixEllipse(168, 45, 5, 3, '#78bb7c', 't2')}
    {/* fence */}
    <rect x="0" y="66" width="192" height="2" fill="#c9a074" />
    <rect x="0" y="71" width="192" height="2" fill="#c9a074" />
    {Array.from({ length: 13 }, (_, i) => (
      <rect key={i} x={6 + i * 15} y="62" width="3" height="14" fill="#a9825a" />
    ))}
    {/* meadow ground */}
    <rect y="76" width="192" height="32" fill="#a8d65e" />
    <rect y="76" width="192" height="1" fill="#8fbf4e" />
    {MEADOW_TUFTS.map(([x, y], i) => <rect key={`t${i}`} x={x} y={y} width="1" height="2" fill={i % 3 ? '#86b84a' : '#d5e88b'} />)}
    {MEADOW_FLOWERS.map(([x, y], i) => (
      <g key={`f${i}`}>
        <rect x={x} y={y} width="2" height="2" fill={FLOWER_COLORS[i % FLOWER_COLORS.length]} />
        <rect x={x} y={y + 2} width="1" height="2" fill="#4e9866" />
      </g>
    ))}
  </svg>
);

// ---------- Frog: glowing mushroom forest ----------
const FIREFLIES = scatter(14, 9, 6, 186, 18, 70);
const MOSS_LIGHT = scatter(30, 51, 0, 188, 74, 106);
const MOSS_DARK = scatter(30, 61, 0, 188, 74, 106);

const MushroomScene = (
  <svg viewBox="0 0 192 108" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="192" height="108" fill="#173c44" />
    <rect y="30" width="192" height="30" fill="#1f4f55" />
    <rect y="58" width="192" height="16" fill="#2a6a62" />
    {/* distant trunks */}
    {[14, 52, 88, 128, 176].map((x, i) => (
      <g key={x}>
        <rect x={x} y="0" width={6 + (i % 2) * 2} height="72" fill="#12323a" />
        {pixEllipse(x + 3, 6, 14, 6, '#12323a', `tc${i}`)}
      </g>
    ))}
    <rect y="54" width="192" height="20" fill="rgba(190,255,225,0.08)" />
    {/* mushrooms, back to front */}
    {mushroom(150, 74, 20, 12, 22, '#9a64c0', '#f4e8ff', 'mu1')}
    {mushroom(40, 74, 24, 14, 24, '#d8505a', '#fff4e8', 'mu2')}
    {mushroom(94, 76, 9, 6, 9, '#f2a04a', '#fff4e8', 'mu3')}
    {mushroom(178, 78, 8, 5, 7, '#d8505a', '#fff4e8', 'mu4')}
    {mushroom(10, 80, 7, 4, 6, '#9a64c0', '#f4e8ff', 'mu5')}
    <g className="water-shimmer">
      {FIREFLIES.map(([x, y], i) => <rect key={i} x={x} y={y} width="2" height="2" fill="#f2e86a" style={{ animationDelay: `${(i * 0.4) % 3}s` }} />)}
    </g>
    {/* mossy ground */}
    <rect y="72" width="192" height="36" fill="#3f7a48" />
    <rect y="72" width="192" height="2" fill="#5a9a58" />
    {MOSS_DARK.map(([x, y], i) => <rect key={`d${i}`} x={x} y={y} width="4" height="1" fill="#2e6038" />)}
    {MOSS_LIGHT.map(([x, y], i) => <rect key={`l${i}`} x={x} y={y} width="2" height="2" fill="#6aa862" />)}
    {[22, 70, 120, 160].map((x, i) => (
      <g key={x}>
        <rect x={x} y={92 + (i % 2) * 6} width="3" height="3" fill="#f2e86a" />
        <rect x={x + 1} y={95 + (i % 2) * 6} width="1" height="2" fill="#f1e4c4" />
      </g>
    ))}
  </svg>
);

// ---------- Ghost: moonlit rocky wasteland ----------
const STARS = scatter(22, 13, 2, 190, 2, 40);
const PEBBLES = scatter(26, 71, 0, 188, 74, 106);
const CRACKS = scatter(12, 81, 0, 180, 76, 104);

const WastelandScene = (
  <svg viewBox="0 0 192 108" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <rect width="192" height="108" fill="#2c2a4a" />
    <rect y="22" width="192" height="22" fill="#3a3560" />
    <rect y="44" width="192" height="14" fill="#4f4276" />
    <rect y="58" width="192" height="16" fill="#8a5f84" />
    <g className="water-shimmer">
      {STARS.map(([x, y], i) => <rect key={i} x={x} y={y} width="1" height="1" fill="#f4f0d8" style={{ animationDelay: `${(i * 0.5) % 3}s` }} />)}
    </g>
    {pixEllipse(150, 24, 14, 14, '#5a4f86', 'halo')}
    {pixEllipse(150, 24, 10, 10, '#f4f0d8', 'moon')}
    <rect x="146" y="20" width="4" height="3" fill="#d8d4b8" />
    <rect x="152" y="28" width="3" height="2" fill="#d8d4b8" />
    <polygon points="0,74 0,46 14,34 24,44 38,28 52,42 66,36 80,50 96,32 110,46 124,38 140,52 158,36 172,48 192,40 192,74" fill="#2a2450" />
    <polygon points="0,74 0,60 12,52 22,60 40,50 56,62 74,54 92,64 112,52 130,62 150,54 170,64 192,56 192,74" fill="#3a3068" />
    <rect y="60" width="192" height="14" fill="rgba(220,205,255,0.08)" />
    {/* dead tree */}
    <g fill="#1a1830">
      <rect x="24" y="38" width="4" height="36" />
      <rect x="14" y="44" width="10" height="2" />
      <rect x="12" y="38" width="2" height="8" />
      <rect x="28" y="48" width="10" height="2" />
      <rect x="38" y="42" width="2" height="8" />
      <rect x="20" y="32" width="2" height="8" />
      <rect x="28" y="34" width="6" height="2" />
    </g>
    {/* ground */}
    <rect y="72" width="192" height="36" fill="#5a5a6e" />
    <rect y="72" width="192" height="2" fill="#74748a" />
    {PEBBLES.map(([x, y], i) => <rect key={`p${i}`} x={x} y={y} width={i % 3 ? 2 : 4} height="1" fill={i % 2 ? '#7a7a90' : '#46465a'} />)}
    {CRACKS.map(([x, y], i) => <rect key={`c${i}`} x={x} y={y} width="1" height="3" fill="#3a3a4e" />)}
    {pixEllipse(20, 90, 14, 6, '#74748a', 'b1')}
    {pixEllipse(16, 88, 8, 3, '#8c8ca2', 'b1h')}
    {pixEllipse(172, 94, 16, 7, '#6a6a80', 'b2')}
    {pixEllipse(168, 91, 9, 3, '#8c8ca2', 'b2h')}
    {pixEllipse(100, 100, 8, 3, '#74748a', 'b3')}
    {/* crooked gravestone */}
    <g>
      <rect x="130" y="80" width="10" height="14" fill="#8c8ca2" />
      <rect x="131" y="78" width="8" height="2" fill="#8c8ca2" />
      <rect x="132" y="77" width="6" height="1" fill="#8c8ca2" />
      <rect x="134" y="82" width="2" height="6" fill="#5a5a6e" />
      <rect x="132" y="84" width="6" height="2" fill="#5a5a6e" />
    </g>
  </svg>
);

const SCENES = { blob: LagoonScene, cat: MeadowScene, frog: MushroomScene, ghost: WastelandScene };

export default function HabitatScene({ children, overlay, corner, variant, label, species, className = '' }) {
  const cls = ['habitat-scene', variant ? `habitat-scene--${variant}` : '', className].filter(Boolean).join(' ');
  return (
    <div className={cls} role={label ? 'img' : undefined} aria-label={label}>
      {SCENES[species] || PondScene}
      {corner && <div className="habitat-scene__corner">{corner}</div>}
      {children && <div className="habitat-scene__stage">{children}</div>}
      {overlay && <div className="habitat-scene__overlay">{overlay}</div>}
    </div>
  );
}
