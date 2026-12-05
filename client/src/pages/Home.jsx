import { Link } from 'react-router-dom';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';

const STAGES = ['Egg', 'Baby', 'Teen', 'Adult'];

export default function Home({ me }) {
  const { pet } = me || {};

  if (!pet) {
    return (
      <div className="welcome">
        <HabitatScene variant="tall">
          <PetSprite pet={{ species: 'blob', stage: 'egg' }} />
        </HabitatScene>
        <section className="welcome__card">
          <h1>Your world is waiting</h1>
          <p>Hatch a pet, then choose the crypto tokens that feed it.</p>
          <Link to="/hatch" className="btn btn--toy btn--lg">Hatch your pet</Link>
          <div className="lifecycle" style={{ marginTop: 16 }} aria-label="Growth stages: Egg, Baby, Teen, Adult">
            {STAGES.map((s, i) => (
              <span key={s} style={{ display: 'contents' }}>
                {i > 0 && <span className="lifecycle__arrow" aria-hidden="true">›</span>}
                <span className="lifecycle__step">{s}</span>
              </span>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="welcome">
      <HabitatScene variant="tall" species={pet.species}>
        <PetSprite pet={pet} />
      </HabitatScene>
      <section className="welcome__card">
        <h1>{pet.name}</h1>
        <p>
          {pet.status === 'dead'
            ? 'Your little friend has passed away.'
            : `A ${pet.stage || 'little'} ${pet.species} feeling ${pet.mood || 'calm'}.`}
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to={`/pet/${pet.id}`} className={`btn btn--lg${pet.status === 'dead' ? '' : ' btn--toy'}`}>
            {pet.status === 'dead' ? `Remember ${pet.name}` : `Visit ${pet.name}`}
          </Link>
          {pet.status === 'dead' && <Link to="/hatch" className="btn btn--toy btn--lg">Hatch a new pet</Link>}
        </div>
      </section>
    </div>
  );
}
