import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { Admin } from './models/Admin.js';

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the database has none. */
async function ensureAdmin() {
  if (await Admin.exists({})) return;
  if (!env.adminEmail || !env.adminPassword) {
    console.warn('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart to create one.');
    return;
  }
  await Admin.create({
    name: env.adminName,
    email: env.adminEmail,
    passwordHash: await Admin.hashPassword(env.adminPassword),
    role: 'owner',
  });
  console.log(`Created admin account ${env.adminEmail}`);
}

async function start() {
  await connectDB();
  await ensureAdmin();
  createApp().listen(env.port, () => console.log(`API ready on http://localhost:${env.port}`));
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
