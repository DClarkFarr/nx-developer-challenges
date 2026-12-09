import { close } from './db';
import { resetSeed } from './seed';

await resetSeed({ hard: process.argv.includes('--hard') });
console.log('sql-transactions data reset');
await close();
