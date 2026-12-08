import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Project } from '../data/portfolioData';
import { ProjectThumbnail } from './ProjectThumbnail';

interface ProjectCardProps {
  project: Project;
  onSelect: (project: Project) => void;
  sizes?: string;
}

const formatCategoryLabel = (raw: string): string => {
  return raw.replace(/\s*\/\/\s*/g, ' • ');
};

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onSelect,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 420px',
}) => {
  const isHighlightedDomain =
    project.domain === 'robotics' ||
    project.domain === 'iot_embedded' ||
    project.domain === 'ai_desktop';

  return (
    <article className="bg-surface-container p-4 sm:p-5 rounded-2xl flex flex-col justify-between gap-4 group card-interactive border border-outline-variant/30 h-full">
      <div className="flex flex-col gap-3.5">
        {/* Consistent 16:9 Responsive Visual */}
        <div
          onClick={() => onSelect(project)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(project);
            }
          }}
          aria-label={`Open project details for ${project.title}`}
          className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary rounded-xl"
        >
          <ProjectThumbnail
            project={project}
            sizes={sizes}
            className="group-hover:scale-[1.02] transition-transform duration-300"
          />
        </div>

        {/* Category & Period */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium tracking-wide uppercase truncate ${
              isHighlightedDomain
                ? 'bg-secondary/12 text-secondary'
                : 'bg-surface-container-high text-on-surface-variant'
            }`}
          >
            {formatCategoryLabel(project.category)}
          </span>
          {project.period && (
            <span className="text-xs text-outline shrink-0">{project.period}</span>
          )}
        </div>

        {/* Title & Concise Summary */}
        <div className="space-y-1.5">
          <h3
            onClick={() => onSelect(project)}
            className="font-heading-lg text-lg sm:text-xl font-semibold text-on-surface group-hover:text-secondary transition-colors leading-snug cursor-pointer"
          >
            {project.title}
          </h3>
          <p className="text-sm text-on-surface-variant leading-relaxed line-clamp-3">
            {project.summary}
          </p>
        </div>
      </div>

      {/* Tech Stack & Relevant Links */}
      <div className="flex flex-col gap-3.5 pt-1">
        <div className="flex flex-wrap gap-1.5">
          {project.tags.slice(0, 4).map((tag, idx) => (
            <span
              key={idx}
              className="px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant/25 font-mono-code text-xs text-on-surface-variant"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/25 text-xs sm:text-sm font-medium">
          <button
            type="button"
            onClick={() => onSelect(project)}
            className="text-on-surface hover:text-secondary transition-colors cursor-pointer"
          >
            View Details
          </button>

          <div className="flex items-center gap-3.5 shrink-0">
            {project.demoUrl && (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-secondary hover:underline"
              >
                <span>Live Demo</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
            {project.repoUrl && (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 hover:underline ${
                  project.demoUrl ? 'text-on-surface-variant hover:text-on-surface' : 'text-secondary'
                }`}
              >
                <span>GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export default ProjectCard;
