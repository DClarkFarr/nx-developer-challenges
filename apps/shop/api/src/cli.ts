import { close } from './db';
import { resetSeed } from './seed';

await resetSeed({ hard: process.argv.includes('--hard') });
console.log('shop data reset');
await close();
