import mongoose from 'mongoose';
import { COMPONENT_CATEGORIES } from './Component.js';

/**
 * A Project is a kind of robot ("Soccer Robot"). Each published Guide is one
 * build of that project with a specific set of components.
 * `slots` tell the configurator which choices to show the learner.
 */
const slotSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    category: { type: String, enum: COMPONENT_CATEGORIES, required: true },
    help: { type: String, default: '' },
  },
  { _id: false },
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    summary: { type: String, default: '' },
    description: { type: String, default: '' },
    coverImage: { url: String, publicId: String },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    slots: { type: [slotSchema], default: [] },
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Project = mongoose.model('Project', projectSchema);
