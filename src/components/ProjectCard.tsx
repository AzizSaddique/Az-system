import React from 'react';
import { Project, ProjectDomain } from '../data/portfolioData';
import {
  Code,
  Dns,
  Layers,
  Memory,
  NorthEast,
  PhoneAndroid,
  PrecisionManufacturing,
  Public,
  SmartToy,
  Terminal,
} from './Icons';
import { ProjectThumbnail } from './ProjectThumbnail';

interface ProjectCardProps {
  project: Project;
  onSelect: (project: Project) => void;
  sizes?: string;
}

const getDomainIcon = (domain?: ProjectDomain) => {
  switch (domain) {
    case 'robotics':
      return <PrecisionManufacturing className="text-secondary text-[20px] shrink-0" />;
    case 'iot_embedded':
      return <Memory className="text-secondary text-[20px] shrink-0" />;
    case 'backend_api':
      return <Dns className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
    case 'database':
      return <Layers className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
    case 'mobile_app':
      return <PhoneAndroid className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
    case 'ai_desktop':
      return <SmartToy className="text-secondary text-[20px] shrink-0" />;
    case 'data_science':
      return <Terminal className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
    case 'fullstack_web':
      return <Public className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
    default:
      return <Code className="text-outline group-hover:text-secondary transition-colors text-[20px] shrink-0" />;
  }
};

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onSelect,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 380px',
}) => {
  const statusMetric = project.metrics?.[0]?.value || project.githubMeta?.language || project.period;
  const isHighlightedDomain =
    project.domain === 'robotics' ||
    project.domain === 'iot_embedded' ||
    project.domain === 'ai_desktop';

  return (
    <article className="bg-surface-container p-4 sm:p-space-lg rounded-2xl flex flex-col justify-between gap-space-md shadow-lg group hover:bg-surface-container-high transition-colors card-interactive border border-outline-variant/20 hover:border-secondary/30 h-full">
      <div className="flex flex-col gap-space-sm">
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
          aria-label={`Inspect case study for ${project.title}`}
          className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary/50 rounded-xl"
        >
          <ProjectThumbnail
            project={project}
            sizes={sizes}
            className="group-hover:scale-[1.03] transition-transform duration-500"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-space-xs">
          <span
            className={`px-space-xs py-0.5 rounded font-mono-label text-[10px] sm:text-mono-label truncate ${
              isHighlightedDomain
                ? 'bg-secondary/15 text-secondary'
                : 'bg-surface-container-highest text-outline'
            }`}
          >
            {project.category}
          </span>
          {getDomainIcon(project.domain)}
        </div>

        <h3 className="font-heading-lg text-lg sm:text-xl text-on-surface group-hover:text-secondary transition-colors leading-snug">
          {project.title}
        </h3>

        <p className="font-body-regular text-sm text-on-surface-variant line-clamp-3">
          {project.summary}
        </p>
      </div>

      <div className="flex flex-col gap-space-sm pt-space-xs">
        <div className="flex flex-wrap gap-1.5 font-mono-code text-[12px] text-on-surface-variant">
          {project.tags.slice(0, 4).map((tag, idx) => (
            <span
              key={idx}
              className="bg-surface-container-low px-space-xs py-0.5 rounded border border-outline-variant/15"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 font-mono-label text-[11px] sm:text-mono-label text-outline pt-space-xs border-t border-outline-variant/15">
          <span className="truncate">{statusMetric}</span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelect(project)}
              className="hover:text-on-surface hover:underline btn-micro cursor-pointer"
            >
              DETAILS
            </button>
            {project.demoUrl ? (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-secondary font-bold flex items-center gap-1 hover:underline btn-micro group/link"
              >
                VIEW DEMO{' '}
                <NorthEast className="text-[14px] transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
              </a>
            ) : project.repoUrl ? (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-secondary font-bold flex items-center gap-1 hover:underline btn-micro group/link"
              >
                GITHUB{' '}
                <NorthEast className="text-[14px] transition-transform duration-200 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
};

export default ProjectCard;
