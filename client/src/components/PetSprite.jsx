// Pixel-art pets drawn as SVG rects on a 16x16 grid (no image assets, so they stay crisp at any size).
// Contract is unchanged: <PetSprite pet={{ species, mood, stage, status }} />.
// Stage 'egg' renders a species-tinted egg; baby/teen/adult scale the species sprite.

const INK = '#293b36';

const PALETTES = {
  cat:    { b: '#f0a050', l: '#f8c88a', s: '#c97a30', w: '#fff4dc' },
  dog:    { b: '#c89b6a', l: '#e8c9a0', s: '#9a6f44', w: '#fff8ec' },
  turtle: { b: '#8fbf6a', l: '#b3895c', s: '#7a5c3e', w: '#e8f0c8' },
  fox:    { b: '#e8853a', l: '#f8b06a', s: '#c05a1a', w: '#fff0dc' }
};

// 16 columns x 15 rows each (row 15 is reserved for the ground shadow).
const BODIES = {
  cat: [
    '................',
    '................',
    '...o........o...',
    '...oo......oo...',
    '...obo....obo...',
    '...obbooooobbo..',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '...obbwwwwwbbo..',
    '...obbbwwwbbbo..',
    '....obbbbbbbo...',
    '.....ooooooo....',
    '................'
  ],
  dog: [
    '................',
    '................',
    '...oo......oo...',
    '..owwo....owwo..',
    '..owbo....obwo..',
    '..obbooooobbo...',
    '...obbbbbbbbo...',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '...obbwwwwbbbo..',
    '...obbwwwwwbbo..',
    '...obbbbwwbbbo..',
    '....obbbbbbbo...',
    '.....ooooooo....',
    '................'
  ],
  turtle: [
    '................',
    '................',
    '................',
    '......oooo......',
    '.....obbbbo.....',
    '....obwbbwbo....',
    '...ossssssso....',
    '..oslllllllso...',
    '..oslssllsslso..',
    '..oslssllsslso..',
    '..oslllllllso...',
    '...ossssssso....',
    '...obbbbbbbbo...',
    '..obbo....obbo..',
    '...oo......oo...'
  ],
  fox: [
    '................',
    '..o..........o..',
    '..oo........oo..',
    '..obo......obo..',
    '..obbo....obbo..',
    '..obbboooobbbo..',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '...obbwwwwwbbo..',
    '...obbbwwwbbbo..',
    '...obbbbbbbbbo..',
    '...obbbbbbbbbo..',
    '....obbbbbbbo...',
    '.....ooooooo....',
    '................'
  ]
};

const EGG = [
  '................',
  '......oooo......',
  '.....owwwwo.....',
  '....owwwwwwo....',
  '...owwwwwwwwo...',
  '...owwssswwwo...',
  '...owwsswwwwo...',
  '..owwwwwwwwwwo..',
  '..owwwwwwwsswo..',
  '..owwwwwwwsswo..',
  '..owwssswwwwwo..',
  '..owwwwwwwwwwo..',
  '...owwwwwwwwo...',
  '...oowwwwwwoo...',
  '....oooooooo....'
];

// Face anchors per species: left eye, right eye, mouth-left.
const FACES = {
  cat:    { eyes: [[5, 8], [10, 8]], mouth: [6, 11] },
  dog:    { eyes: [[5, 7], [10, 7]], mouth: [6, 10] },
  turtle: { eyes: [[6, 5], [9, 5]], mouth: [7, 5] },
  fox:    { eyes: [[5, 6], [10, 6]], mouth: [6, 9] }
};

const MOUTHS = {
  happy: [[0, 0], [1, 1], [2, 1], [3, 0]],
  calm:  [[1, 0], [2, 0]],
  sad:   [[0, 1], [1, 0], [2, 0], [3, 1]],
  sick:  [[0, 1], [1, 0], [2, 1], [3, 0]]
};

const STAGE_SCALE = { egg: 0.8, baby: 0.7, teen: 0.88, adult: 1 };
const MOOD_LABELS = { happy: 'happy', calm: 'calm', sad: 'sad', sick: 'sick' };

function Rects({ rows, colors }) {
  const out = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') { x++; continue; }
      let end = x;
      while (end + 1 < row.length && row[end + 1] === ch) end++;
      out.push(<rect key={`${y}-${x}`} x={x} y={y} width={end - x + 1} height="1" fill={colors[ch]} />);
      x = end + 1;
    }
  });
  return <>{out}</>;
}

function px(x, y, fill, key) {
  return <rect key={key} x={x} y={y} width="1" height="1" fill={fill} />;
}

export default function PetSprite({ pet }) {
  const species = PALETTES[pet.species] ? pet.species : 'cat';
  const dead = pet.status === 'dead';
  const mood = dead ? 'dead' : (MOUTHS[pet.mood] ? pet.mood : 'calm');
  const stage = STAGE_SCALE[pet.stage] ? pet.stage : 'adult';
  const isEgg = stage === 'egg' && !dead;
  const palette = { o: INK, ...PALETTES[species] };
  const face = FACES[species];

  let filter;
  if (dead) filter = 'grayscale(1) brightness(0.9)';
  else if (mood === 'sick') filter = 'hue-rotate(55deg) saturate(0.75)';

  const bodyColors = isEgg ? { o: INK, w: '#fff4dc', s: PALETTES[species].b } : palette;
  const label = dead
    ? `${pet.name || 'Your pet'}, a ${species}, has passed away`
    : isEgg
      ? `${pet.name || 'Your pet'}, an egg`
      : `${pet.name || 'Your pet'}, a ${stage} ${species}, feeling ${MOOD_LABELS[mood] || 'calm'}`;

  const features = [];
  if (!isEgg) {
    const eyeFill = INK;
    face.eyes.forEach(([x, y], i) => {
      if (dead) {
        [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(([dx, dy], j) => features.push(px(x - 1 + dx, y + dy - 0, eyeFill, `x${i}${j}`)));
      } else if (mood === 'sick') {
        features.push(<rect key={`e${i}`} x={x - 1} y={y + 1} width="3" height="1" fill={eyeFill} />);
      } else {
        features.push(<rect key={`e${i}`} x={x} y={y} width="1" height="2" fill={eyeFill} />);
      }
    });
    const mouth = dead ? [[1, 1], [2, 1]] : MOUTHS[mood];
    const [mx, my] = face.mouth;
    mouth.forEach(([dx, dy], i) => features.push(px(mx + dx, my + dy, eyeFill, `m${i}`)));
    if (mood === 'sad') features.push(px(face.eyes[0][0], face.eyes[0][1] + 2, '#55c5d9', 'tear'));
    if (mood === 'happy') {
      features.push(px(face.eyes[0][0] - 1, face.eyes[0][1] + 2, '#f29bb8', 'blush0'));
      features.push(px(face.eyes[1][0] + 1, face.eyes[1][1] + 2, '#f29bb8', 'blush1'));
    }
  }

  const blinkable = !isEgg && !dead && mood !== 'sick';

  return (
    <div
      className={`pet-sprite pet-sprite--${isEgg ? 'egg' : mood}`}
      style={{ transform: `scale(${STAGE_SCALE[stage]})`, transformOrigin: '50% 100%' }}
    >
      <svg viewBox="0 0 16 16" role="img" aria-label={label} shapeRendering="crispEdges">
        <rect x="3" y="15" width="10" height="1" fill="rgba(41,59,54,0.28)" />
        <g className="pet-sprite__body" style={filter ? { filter } : undefined}>
          <Rects rows={isEgg ? EGG : BODIES[species]} colors={bodyColors} />
          {features}
          {blinkable && (
            <g className="pet-sprite__blink">
              {face.eyes.map(([x, y], i) => (
                <rect key={i} x={x} y={y} width="1" height="2" fill={palette.b} />
              ))}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
