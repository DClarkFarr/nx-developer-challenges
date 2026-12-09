import { useSeedHooks } from '@dc/challenge-kit/vitest';
import { close } from './db';
import { resetState } from './seed';

// Big tables are seeded once (first hook of the first run); every test starts with no idx_/ft_ indexes.
useSeedHooks(() => resetState(), close);
