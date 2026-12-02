const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bonk,jito');
const d = await r.json();
console.log(Array.isArray(d) ? d.map(x => `${x.id} chg=${x.price_change_percentage_24h} vol=${x.total_volume}`) : d);
