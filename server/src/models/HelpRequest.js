import mongoose from 'mongoose';

/** "I got stuck" reports sent from the bottom of a guide. */
const helpRequestSchema = new mongoose.Schema(
  {
    guide: { type: mongoose.Schema.Types.ObjectId, ref: 'Guide', required: true, index: true },
    step: { type: Number, min: 1 }, // 1-based step number, empty = "not sure / general"
    stepTitle: { type: String, default: '' }, // copy of the title at the time, in case steps are reordered later
    message: { type: String, required: true },
    name: { type: String, default: '' },
    email: { type: String, default: '', lowercase: true, trim: true },
    status: { type: String, enum: ['open', 'answered', 'closed'], default: 'open', index: true },
    adminNote: { type: String, default: '' },
    faqAdded: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const HelpRequest = mongoose.model('HelpRequest', helpRequestSchema);
