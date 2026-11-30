import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { Guide } from '../models/Guide.js';
import { Project } from '../models/Project.js';
import { Component } from '../models/Component.js';
import { ContentRequest } from '../models/ContentRequest.js';
import { HelpRequest } from '../models/HelpRequest.js';

const router = Router();

router.get('/', requireAdmin, async (_req, res) => {
  const [published, drafts, projects, components, openRequests, topRequests, recentGuides, popularGuides, openHelp] = await Promise.all([
    Guide.countDocuments({ status: 'published' }),
    Guide.countDocuments({ status: 'draft' }),
    Project.countDocuments(),
    Component.countDocuments(),
    ContentRequest.countDocuments({ status: 'open' }),
    ContentRequest.find({ status: { $in: ['open', 'planned', 'in-progress'] } })
      .populate('project', 'title')
      .populate('components', 'name')
      .sort({ votes: -1 })
      .limit(5)
      .lean(),
    Guide.find().select('title status updatedAt project').populate('project', 'title').sort({ updatedAt: -1 }).limit(6).lean(),
    Guide.find({ status: 'published' }).select('title slug views helpful').sort({ views: -1 }).limit(5).lean(),
    HelpRequest.countDocuments({ status: 'open' }),
  ]);
  res.json({ counts: { published, drafts, projects, components, openRequests, openHelp }, topRequests, recentGuides, popularGuides });
});

export default router;
