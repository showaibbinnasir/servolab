/**
 * npm run add-default-pins
 * Adds pin layouts (for the wiring-diagram editor) to starter components that
 * don't have pins yet. Safe to run more than once; never overwrites your edits.
 */
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Component } from '../models/Component.js';
import { DEFAULT_PINS } from '../data/defaultPins.js';

await connectDB();
let updated = 0;
for (const [slug, pins] of Object.entries(DEFAULT_PINS)) {
  const res = await Component.updateOne({ slug, $or: [{ pins: { $exists: false } }, { pins: { $size: 0 } }] }, { $set: { pins } });
  if (res.modifiedCount) {
    updated += 1;
    console.log(`  + pins added to ${slug}`);
  }
}
console.log(updated ? `Done: ${updated} component(s) updated.` : 'Nothing to do: every starter component already has pins (or was renamed).');
await mongoose.disconnect();
