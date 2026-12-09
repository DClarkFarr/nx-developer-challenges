import { close } from './db';
import { resetState } from './seed';

// `reset`          → drop your idx_/ft_ indexes + clear the summary table (big tables are kept)
// `reset --hard`   → also wipe and re-generate every large table (takes a minute or two)
const hard = process.argv.includes('--hard');
await resetState({ hard });
console.log(hard ? 'sql-performance data regenerated' : 'sql-performance indexes + summary data reset');
await close();
