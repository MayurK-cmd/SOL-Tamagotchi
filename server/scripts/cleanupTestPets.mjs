// One-off: remove test pets created by e2e scripts. Run with server down.
import mongoose from 'mongoose';
import { config } from '../src/config.js';

await mongoose.connect(config.mongoUri);
const { Pet } = await import('../src/models/Pet.js');
const res = await Pet.deleteMany({
  $or: [
    { name: /^Renamed\d+$/ },
    { name: /^Testy\d*$/ },
    { name: 'Zappy' }
  ]
});
console.log('removed test pets:', res.deletedCount);
await mongoose.disconnect();
