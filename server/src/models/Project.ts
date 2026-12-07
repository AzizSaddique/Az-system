import mongoose, { Schema, Model } from 'mongoose';

export type ProjectDomain =
  | 'iot_embedded'
  | 'robotics'
  | 'fullstack_web'
  | 'backend_api'
  | 'database'
  | 'mobile_app'
  | 'ai_desktop'
  | 'data_science'
  | 'software_engineering';

export type ThumbnailSource =
  | 'manual'
  | 'repo_screenshot'
  | 'repo_diagram'
  | 'repo_asset'
  | 'ai_generated'
  | 'fallback';

export interface ProjectMetric {
  label: string;
  value: string;
}

export interface ProjectThumbnailMeta {
  url: string;
  urlLarge?: string;
  fallbackStaticUrl?: string;
  source: ThumbnailSource;
  isManual: boolean;
  alt: string;
  width: number;
  height: number;
  aspectRatio: string;
  originalRepoAssetUrl?: string;
  storageKey?: string;
  sha256?: string;
  promptHash?: string;
  generatedModel?: string;
  generatedAt?: string;
  lastVerifiedAt?: string;
}

export interface ProjectGithubMeta {
  owner: string;
  repo: string;
  defaultBranch: string;
  language?: string | null;
  topics: string[];
  stars: number;
  forks: number;
  pushedAt?: string;
  updatedAt?: string;
  lastSyncedAt?: string;
}

export interface ProjectRecord {
  id: string;
  slug: string;
  githubId?: number;
  repoFullName?: string;
  title: string;
  subtitle: string;
  category: string;
  domain: ProjectDomain;
  badge?: string;
  period: string;
  summary: string;
  fullDescription: string;
  imageUrl: string;
  thumbnail: ProjectThumbnailMeta;
  tags: string[];
  metrics: ProjectMetric[];
  highlights: string[];
  architectureDetails?: string[];
  supervisor?: string;
  institution?: string;
  achievement?: string;
  hardwarePhotos?: Array<{ url: string; caption: string; tag: string }>;
  appScreenshots?: Array<{ url: string; caption: string; screen: string }>;
  awardPhotos?: Array<{ url: string; caption: string }>;
  demoUrl?: string;
  repoUrl?: string;
  isCurated: boolean;
  displayOrder: number;
  githubMeta?: ProjectGithubMeta;
}

export const PROJECT_DOMAINS: ProjectDomain[] = [
  'iot_embedded',
  'robotics',
  'fullstack_web',
  'backend_api',
  'database',
  'mobile_app',
  'ai_desktop',
  'data_science',
  'software_engineering',
];

export const THUMBNAIL_SOURCES: ThumbnailSource[] = [
  'manual',
  'repo_screenshot',
  'repo_diagram',
  'repo_asset',
  'ai_generated',
  'fallback',
];

const ProjectMetricSchema = new Schema<ProjectMetric>(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const ProjectThumbnailMetaSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    urlLarge: { type: String, trim: true },
    fallbackStaticUrl: { type: String, trim: true },
    source: {
      type: String,
      enum: THUMBNAIL_SOURCES,
      required: true,
      default: 'fallback',
    },
    isManual: { type: Boolean, required: true, default: false },
    alt: { type: String, required: true, trim: true },
    width: { type: Number, required: true, default: 640 },
    height: { type: Number, required: true, default: 360 },
    aspectRatio: { type: String, required: true, default: '16:9' },
    originalRepoAssetUrl: { type: String, trim: true },
    storageKey: { type: String, trim: true },
    sha256: { type: String, trim: true },
    promptHash: { type: String, trim: true },
    generatedModel: { type: String, trim: true },
    generatedAt: { type: Date },
    lastVerifiedAt: { type: Date },
  },
  { _id: false }
);

const ProjectGithubMetaSchema = new Schema(
  {
    owner: { type: String, required: true, trim: true },
    repo: { type: String, required: true, trim: true },
    defaultBranch: { type: String, required: true, default: 'main' },
    language: { type: String, default: null },
    topics: { type: [String], default: [] },
    stars: { type: Number, default: 0 },
    forks: { type: Number, default: 0 },
    pushedAt: { type: Date },
    updatedAt: { type: Date },
    lastSyncedAt: { type: Date },
  },
  { _id: false }
);

const ProjectSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    githubId: {
      type: Number,
      sparse: true,
      unique: true,
    },
    repoFullName: {
      type: String,
      trim: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    domain: {
      type: String,
      enum: PROJECT_DOMAINS,
      required: true,
      default: 'software_engineering',
    },
    badge: { type: String, trim: true },
    period: { type: String, required: true, default: 'Active' },
    summary: { type: String, required: true, trim: true },
    fullDescription: { type: String, required: true, trim: true },
    imageUrl: { type: String, required: true, trim: true },
    thumbnail: { type: ProjectThumbnailMetaSchema, required: true },
    tags: { type: [String], default: [] },
    metrics: { type: [ProjectMetricSchema], default: [] },
    highlights: { type: [String], default: [] },
    architectureDetails: { type: [String], default: undefined },
    supervisor: { type: String, trim: true },
    institution: { type: String, trim: true },
    achievement: { type: String, trim: true },
    hardwarePhotos: { type: [Schema.Types.Mixed], default: undefined },
    appScreenshots: { type: [Schema.Types.Mixed], default: undefined },
    awardPhotos: { type: [Schema.Types.Mixed], default: undefined },
    demoUrl: { type: String, trim: true },
    repoUrl: { type: String, trim: true },
    isCurated: { type: Boolean, required: true, default: false },
    displayOrder: { type: Number, required: true, default: 100 },
    githubMeta: { type: ProjectGithubMetaSchema, default: undefined },
  },
  {
    collection: 'projects',
    timestamps: true,
  }
);

export const ProjectModel: Model<any> =
  (mongoose.models.Project as Model<any>) || mongoose.model('Project', ProjectSchema);
