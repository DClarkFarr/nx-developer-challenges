import { createApp } from './app';
import { resetSeed } from './seed';

const PORT = Number(process.env['PORT'] ?? 3340);

if (process.env['KEEP_DATA'] !== '1') await resetSeed(); // fresh data on every start (KEEP_DATA=1 to keep)
createApp().listen(PORT, () => {
  console.log(`shop api on http://localhost:${PORT}`);
  console.log('demo login: ada@example.com / password123  (or register a new account)');
});
