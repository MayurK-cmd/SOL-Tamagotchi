// Shape a pet for the API response. Pure function, no DB.
export function petView(pet, tokensWithData) {
  return {
    id: pet._id,
    owner: pet.owner,
    name: pet.name,
    species: pet.species,
    tokens: tokensWithData || pet.tokens,
    xp: pet.xp,
    stage: pet.stage,
    mood: pet.mood,
    health: pet.health,
    status: pet.status,
    deathReason: pet.deathReason,
    lastUpdated: pet.lastUpdated
  };
}
