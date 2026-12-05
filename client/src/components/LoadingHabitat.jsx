import HabitatScene from './HabitatScene.jsx';
import PetSprite from './PetSprite.jsx';

export default function LoadingHabitat({ text = 'Waking up your little world…' }) {
  return (
    <div className="loading-habitat" role="status" aria-live="polite">
      <HabitatScene variant="tall">
        <PetSprite pet={{ species: 'blob', stage: 'egg' }} />
      </HabitatScene>
      <p className="loading-copy">{text}</p>
    </div>
  );
}
