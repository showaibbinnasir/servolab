import mongoose from 'mongoose';

/** One document (key "site") holding settings the admin edits for the public site. */
const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true },
    heroVideo: {
      url: String, // Cloudinary video URL
      publicId: String,
      posterUrl: String, // optional custom poster image; otherwise a frame from the video
      posterPublicId: String,
    },
    heroLabel: { type: String, default: '' }, // text in the video card's top bar
  },
  { timestamps: true },
);

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);

export async function getSettings() {
  return (await SiteSettings.findOne({ key: 'site' }).lean()) || { key: 'site', heroVideo: {}, heroLabel: '' };
}
