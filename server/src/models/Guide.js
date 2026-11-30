import mongoose from 'mongoose';
import { readingTime } from '../utils/helpers.js';

const stepSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  content: { type: String, default: '' }, // sanitized HTML from the rich text editor
});

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  answer: { type: String, default: '' }, // sanitized HTML
});

const componentUseSchema = new mongoose.Schema(
  {
    component: { type: mongoose.Schema.Types.ObjectId, ref: 'Component', required: true },
    quantity: { type: Number, default: 1, min: 1 },
    note: { type: String, default: '' },
  },
  { _id: false },
);

/** Wiring diagram drawn in the admin editor (validated by utils/diagram.js before saving). */
const diagramSchema = new mongoose.Schema({
  title: { type: String, default: 'Wiring diagram' },
  nodes: { type: [mongoose.Schema.Types.Mixed], default: [] },
  wires: { type: [mongoose.Schema.Types.Mixed], default: [] },
});

const guideSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    excerpt: { type: String, default: '' },
    coverImage: { url: String, publicId: String },
    intro: { type: String, default: '' },
    components: { type: [componentUseSchema], default: [] },
    /** Denormalised list of component ids, used for fast "which guides match my parts" queries. */
    componentIds: { type: [mongoose.Schema.Types.ObjectId], index: true, default: [] },
    tools: [{ type: String, trim: true }],
    steps: { type: [stepSchema], default: [] },
    faqs: { type: [faqSchema], default: [] },
    diagrams: { type: [diagramSchema], default: [] },
    tags: [{ type: String, trim: true, lowercase: true }],
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    estimatedTime: { type: String, default: '' },
    costEstimate: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    featured: { type: Boolean, default: false },
    publishedAt: Date,
    author: { name: String, admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' } },
    seo: { metaTitle: String, metaDescription: String },
    readingTime: { type: Number, default: 1 },
    views: { type: Number, default: 0 },
    helpful: { yes: { type: Number, default: 0 }, no: { type: Number, default: 0 } },
  },
  { timestamps: true },
);

guideSchema.index({ title: 'text', excerpt: 'text', tags: 'text' }, { weights: { title: 5, tags: 3, excerpt: 1 } });
guideSchema.index({ project: 1, status: 1, publishedAt: -1 });

guideSchema.pre('validate', function syncDerived() {
  this.componentIds = [...new Set(this.components.map((c) => String(c.component)))];
  this.readingTime = readingTime([this.intro, ...this.steps.map((s) => s.content), ...this.faqs.map((f) => f.answer)]);
  if (this.status === 'published' && !this.publishedAt) this.publishedAt = new Date();
});

export const Guide = mongoose.model('Guide', guideSchema);
