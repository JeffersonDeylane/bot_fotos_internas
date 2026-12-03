// Reset local WhatsApp pairing data without touching photos or the catalog.
import { existsSync } from 'node:fs';
import { readFile, rm, mkdir, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

const configPath = path.resolve(root, process.env.PHOTO_CONFIG || 'config/settings.json');
const config = JSON.parse(await readFile(configPath, 'utf8'));
const configured = config?.storage?.whatsAppSessionDirectory;
if (typeof configured !== 'string' || !configured.trim()) {
  throw new Error('Configure storage.whatsAppSessionDirectory em config/settings.json.');
}

const target = path.resolve(root, configured);
const forbidden = [
  root,
  path.parse(target).root,
  path.resolve(root, 'data'),
  path.resolve(root, 'config'),
  path.resolve(root, 'src'),
  path.resolve(root, 'photos'),
  ...['databaseDirectory', 'indexDirectory', 'cacheDirectory']
    .map(key => config.storage?.[key])
    .filter(value => typeof value === 'string')
    .map(value => path.resolve(root, value)),
  ...(Array.isArray(config?.photos?.directories) ? config.photos.directories
    .filter(value => typeof value === 'string')
    .map(value => path.resolve(root, value)) : []),
];
if (forbidden.some(dir => target === dir || dir.startsWith(target + path.sep))) {
  throw new Error('Caminho da sessão não é seguro para apagar. Confira storage.whatsAppSessionDirectory.');
}

try {
  const info = await lstat(target);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error('O caminho de autenticação não é um diretório comum.');
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
const log = path.join(root, 'whatsapp.log');
await rm(log, { force: true });
console.log('Sessão local do WhatsApp zerada e whatsapp.log removido, se existia.');
console.log('Execute npm start e leia o novo QR Code.');