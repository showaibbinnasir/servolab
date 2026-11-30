import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Admin } from './models/Admin.js';

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the database has none. */
async function ensureAdmin() {
  if (await Admin.exists({})) return;
  if (!env.adminEmail || !env.adminPassword) {
    console.warn('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create one.');
    return;
  }
  await Admin.create({
    name: env.adminName,
    email: env.adminEmail.toLowerCase(),
    passwordHash: await Admin.hashPassword(env.adminPassword),
    role: 'owner',
  });
  console.log(`Created admin account ${env.adminEmail}`);
}

let ready = null;

/** Database connected + first admin ensured. Runs once per server/function instance. */
export function ensureReady() {
  if (!ready) {
    ready = connectDB()
      .then(ensureAdmin)
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}
