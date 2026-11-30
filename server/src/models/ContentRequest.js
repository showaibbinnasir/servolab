import mongoose from 'mongoose';

/**
 * A learner asking for a guide with a component combination we don't cover yet.
 * Identical asks (same project + same parts) are merged into one request and
 * counted as votes, so the admin can see what is most wanted.
 */
const requesterSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, lowercase: true, trim: true },
    message: String,
    notify: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const contentRequestSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    projectIdea: { type: String, default: '' }, // when the robot type doesn't exist yet
    components: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Component' }],
    otherComponents: { type: String, default: '' },
    signature: { type: String, index: true },
    requesters: { type: [requesterSchema], default: [] },
    votes: { type: Number, default: 1 },
    status: { type: String, enum: ['open', 'planned', 'in-progress', 'done', 'declined'], default: 'open', index: true },
    adminNote: { type: String, default: '' },
    fulfilledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Guide' },
  },
  { timestamps: true },
);

export const ContentRequest = mongoose.model('ContentRequest', contentRequestSchema);
