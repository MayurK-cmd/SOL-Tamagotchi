import { Link } from 'react-router-dom';

export default function Home({ me }) {
  const { pet } = me || {};
  if (!pet) {
    return (
      <main>
        <h1>Hatch your pet</h1>
        <p>You don't have a pet yet.</p>
        <Link to="/hatch"><button className="primary">Hatch one now</button></Link>
      </main>
    );
  }
  return (
    <main>
      <h1>Your pet</h1>
      <Link to={`/pet/${pet.id}`}><button className="primary">Go to {pet.name}</button></Link>
    </main>
  );
}
