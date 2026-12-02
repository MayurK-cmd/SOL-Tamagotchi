// Placeholder art: an emoji per species, tilted by mood.
const SPRITES = {
  blob: '🫧', cat: '🐱', frog: '🐸', ghost: '👻'
};

export default function PetSprite({ pet }) {
  const emoji = SPRITES[pet.species] || '🫧';
  const faces = { happy: '😊', calm: '🙂', sad: '🙁', sick: '🤢' };
  return (
    <div className="sprite">
      {emoji}
      <span style={{ fontSize: 28 }}>{faces[pet.mood] || '🙂'}</span>
    </div>
  );
}
