import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Admin } from './models/Admin.js';

await connectDB();
const email = env.adminEmail.toLowerCase();
const passwordHash = await Admin.hashPassword(env.adminPassword);
await Admin.findOneAndUpdate(
  { email },
  { name: env.adminName, email, passwordHash, role: 'owner' },
  { upsert: true, returnDocument: 'after' },
);
console.log(`Admin ready: ${email} (password from .env)`);
await mongoose.disconnect();