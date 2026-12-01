import { useSeedHooks } from '@dc/challenge-kit/vitest';
import { close } from './db';
import { resetSeed } from './seed';

useSeedHooks(() => resetSeed(), close);
