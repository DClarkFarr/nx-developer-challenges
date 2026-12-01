import { close } from './db';
import { resetSeed } from './seed';

const hard = process.argv.includes('--hard');
await resetSeed({ hard });
console.log(`sql-queries data reset${hard ? ' (hard)' : ''}`);
await close();
