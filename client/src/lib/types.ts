export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface Media {
  url: string;
  publicId?: string;
}

export interface Component {
  _id: string;
  name: string;
  slug: string;
  category: string;
  description?: string;
  image?: Media;
  specs?: { label: string; value: string }[];
  aliases?: string[];
  guideCount?: number;
  /** Typical Bangladesh market price in BDT, per unit */
  price?: number;
  priceNote?: string;
  priceUpdatedAt?: string;
  buyLinks?: { label: string; url: string }[];
  datasheetUrl?: string;
  pins?: { name: string; side: 'left' | 'right' }[];
}

export const WIRE_COLORS = ['red', 'black', 'yellow', 'green', 'blue', 'orange', 'white', 'purple', 'brown', 'grey'] as const;
export type WireColor = (typeof WIRE_COLORS)[number];

export interface DiagramPin {
  id: string;
  name: string;
  side: 'left' | 'right';
}

export interface DiagramNode {
  id: string;
  componentId?: string;
  label: string;
  x: number;
  y: number;
  pins: DiagramPin[];
}

export interface DiagramWire {
  id: string;
  from: { node: string; pin: string };
  to: { node: string; pin: string };
  color: WireColor;
  label?: string;
}

export interface Diagram {
  _id?: string;
  title: string;
  nodes: DiagramNode[];
  wires: DiagramWire[];
}

export interface Slot {
  key: string;
  label: string;
  category: string;
  help?: string;
  options?: (Pick<Component, '_id' | 'name' | 'slug' | 'image'> & { guideCount: number })[];
}

export interface Project {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  description?: string;
  coverImage?: Media;
  difficulty: Difficulty;
  slots: Slot[];
  featured?: boolean;
  published?: boolean;
  order?: number;
  guideCount?: number;
}

export interface ComponentUse {
  component: Component;
  quantity: number;
  note?: string;
}

export interface Step {
  _id?: string;
  title: string;
  content: string;
}

export interface Faq {
  _id?: string;
  question: string;
  answer: string;
}

export interface GuideCard {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage?: Media;
  difficulty: Difficulty;
  estimatedTime?: string;
  readingTime?: number;
  tags: string[];
  project: Pick<Project, '_id' | 'title' | 'slug'>;
  components: ComponentUse[];
  componentIds: string[];
  publishedAt?: string;
  featured?: boolean;
  views?: number;
  match?: { matched: string[]; missing: string[]; score: number };
}

export interface Guide extends Omit<GuideCard, 'project'> {
  project: Pick<Project, '_id' | 'title' | 'slug' | 'slots'>;
  intro: string;
  tools: string[];
  steps: Step[];
  faqs: Faq[];
  diagrams?: Diagram[];
  costEstimate?: string;
  status: 'draft' | 'published';
  author?: { name?: string };
  seo?: { metaTitle?: string; metaDescription?: string };
  helpful?: { yes: number; no: number };
  updatedAt?: string;
}

export interface ContentRequest {
  _id: string;
  project?: Pick<Project, '_id' | 'title' | 'slug'>;
  projectIdea?: string;
  components: Pick<Component, '_id' | 'name' | 'category'>[];
  otherComponents?: string;
  votes: number;
  status: 'open' | 'planned' | 'in-progress' | 'done' | 'declined';
  adminNote?: string;
  requesters?: { name?: string; email?: string; message?: string; createdAt?: string }[];
  fulfilledBy?: { _id: string; title: string; slug: string };
  createdAt?: string;
}

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface SiteSettings {
  heroVideo: { url: string; publicId?: string; posterUrl?: string; posterPublicId?: string } | null;
  heroLabel: string;
}
