import mongoose, { Schema, Model } from 'mongoose';
import { THUMBNAIL_SOURCES, ThumbnailSource } from './Project.js';

export type ThumbnailVariant = '640w' | '1280w';

export interface ProjectThumbnailDocument {
  key: string;
  slug: string;
  variant: ThumbnailVariant;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
  source: ThumbnailSource;
  data: Buffer;
}

const ProjectThumbnailSchema = new Schema<ProjectThumbnailDocument>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    variant: {
      type: String,
      enum: ['640w', '1280w'],
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
      default: 'image/webp',
    },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    source: {
      type: String,
      enum: THUMBNAIL_SOURCES,
      required: true,
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  {
    collection: 'project_thumbnails',
    timestamps: true,
  }
);

export const ProjectThumbnailModel: Model<ProjectThumbnailDocument> =
  (mongoose.models.ProjectThumbnail as Model<ProjectThumbnailDocument>) ||
  mongoose.model<ProjectThumbnailDocument>('ProjectThumbnail', ProjectThumbnailSchema);
