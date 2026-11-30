import mongoose from 'mongoose';

/** Categories double as the "slots" a project can ask the learner to choose. */
export const COMPONENT_CATEGORIES = [
  'microcontroller',
  'motor-driver',
  'motor',
  'wireless',
  'controller',
  'sensor',
  'power',
  'chassis',
  'other',
];

const componentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, enum: COMPONENT_CATEGORIES, required: true, index: true },
    description: { type: String, default: '' },
    image: { url: String, publicId: String },
    specs: [{ label: String, value: String }],
    aliases: [String], // e.g. "UNO R3", "L298" — used by search
  },
  { timestamps: true },
);

componentSchema.index({ name: 'text', aliases: 'text' });

export const Component = mongoose.model('Component', componentSchema);
