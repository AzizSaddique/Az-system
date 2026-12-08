import React, { useState, Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Cpu,
  Mail,
  Play,
  Smartphone,
} from 'lucide-react';
import ecoVideo from '../assets/ecovideo.mp4';
import { PORTFOLIO_DATA, Project } from '../data/portfolioData';
import { ScrollReveal } from '../components/ScrollReveal';
import { LazyImage } from '../components/LazyImage';
import { ProjectCard } from '../components/ProjectCard';
import { usePortfolioProjects } from '../hooks/usePortfolioProjects';

const CaseStudyModal = lazy(() =>
  import('../components/CaseStudyModal').then((module) => ({
    default: module.CaseStudyModal,
  }))
);

export type RepoFilterKey = 'all' | 'web' | 'iot_robotics' | 'data_db' | 'mobile_desktop';

const REPO_FILTERS: Array<{ id: RepoFilterKey; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'web', label: 'Web & Full-Stack' },
  { id: 'iot_robotics', label: 'IoT & Robotics' },
  { id: 'data_db', label: 'Data & Databases' },
  { id: 'mobile_desktop', label: 'Mobile & Desktop' },
];

export const matchesFilter = (project: Project, filter: RepoFilterKey): boolean => {
  if (filter === 'all') return true;
  const domain = project.domain || 'software_engineering';
  if (filter === 'web') {
    return (
      domain === 'fullstack_web' ||
      domain === 'backend_api' ||
      domain === 'software_engineering'
    );
  }
  if (filter === 'iot_robotics') return domain === 'iot_embedded' || domain === 'robotics';
  if (filter === 'data_db') return domain === 'database' || domain === 'data_science';
  if (filter === 'mobile_desktop') return domain === 'mobile_app' || domain === 'ai_desktop';
  return true;
};

type FlagshipMediaView = 'hardware' | 'app' | 'video';

export const ProjectsPage: React.FC = () => {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [repoFilter, setRepoFilter] = useState<RepoFilterKey>('all');
  const [flagshipMedia, setFlagshipMedia] = useState<FlagshipMediaView>('hardware');
  const { allProjects, curatedProjects, importedProjects, isSyncing } = usePortfolioProjects();

  const flagshipProject =
    allProjects.find((p) => p.id === 'ecoplugify') || PORTFOLIO_DATA.projects[0];
  const featuredSecondaryProjects = curatedProjects.filter((p) => p.id !== 'ecoplugify');
  const filteredImportedRepos = importedProjects.filter((p) => matchesFilter(p, repoFilter));

  return (
    <div className="flex flex-col w-full gap-12 sm:gap-16 pb-6 relative">
      {/* Subtle Ambient Accent */}
      <div
        className="absolute top-6 left-1/4 w-80 h-80 rounded-full bg-secondary/8 blur-[120px] pointer-events-none -z-10"
        aria-hidden="true"
      />

      {/* 1. CLEAN PROJECTS HEADER (Immediate paint — no initial opacity block) */}
      <section className="pt-4 sm:pt-6 pb-8 border-b border-outline-variant/25">
        <div className="flex flex-col gap-4 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Portfolio &amp; Open Source
          </p>

          <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl font-bold text-on-surface tracking-tight leading-tight">
            Projects &amp; <span className="text-secondary">Engineering Work</span>
          </h1>

          <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed">
            Featured full-stack applications, embedded IoT hardware prototypes, and public GitHub
            repositories with real project visuals and system schematics.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs font-mono-code">
            <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-on-surface">
              {curatedProjects.length} FEATURED PROJECTS
            </span>

            {importedProjects.length > 0 && (
              <a
                href="#github-repositories"
                className="px-3 py-1.5 rounded-lg bg-secondary/12 border border-secondary/30 text-secondary font-medium hover:bg-secondary/20 transition-colors"
              >
                {importedProjects.length} GITHUB REPOS SYNCED
              </a>
            )}

            <a
              href={PORTFOLIO_DATA.personalInfo.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <span>github.com/AzizSaddique</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 2. FLAGSHIP PROJECT: ECOPLUGIFY */}
      <section className="w-full space-y-6" id="flagship">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Flagship Case Study
          </p>
          <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Featured Systems
          </h2>
        </div>

        <article className="bg-surface-container rounded-2xl p-4 sm:p-6 lg:p-7 border border-outline-variant/30 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Interactive Media Switcher: Hardware Photo / Mobile App UI / Demo Video */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant/25 h-64 sm:h-80 flex items-center justify-center relative">
              {flagshipMedia === 'hardware' && (
                <>
                  <LazyImage
                    alt="EcoPlugify benchtop hardware prototype"
                    className="w-full h-64 sm:h-80 object-contain p-3"
                    wrapperClassName="w-full h-64 sm:h-80"
                    src="/images/ecoplugify/hardware-prototype-640.webp"
                    width={640}
                    height={480}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-md bg-[#070d13]/85 border border-secondary/35 text-secondary text-[11px] font-medium">
                    Hardware Prototype Photo
                  </span>
                </>
              )}

              {flagshipMedia === 'app' && (
                <>
                  <LazyImage
                    alt="EcoPlugify React Native mobile app dashboard"
                    className="h-60 sm:h-72 w-auto object-contain py-2"
                    wrapperClassName="w-full h-64 sm:h-80 flex items-center justify-center"
                    src="/images/ecoplugify/app-dashboard.webp"
                    width={320}
                    height={640}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-md bg-[#070d13]/85 border border-secondary/35 text-secondary text-[11px] font-medium">
                    React Native App Screenshot
                  </span>
                </>
              )}

              {flagshipMedia === 'video' && (
                <video
                  src={ecoVideo}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                  aria-label="EcoPlugify hardware and mobile app demo video"
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => setFlagshipMedia('hardware')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                  flagshipMedia === 'hardware'
                    ? 'bg-secondary/15 border-secondary/45 text-secondary'
                    : 'bg-surface-container-low border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Hardware</span>
              </button>
              <button
                type="button"
                onClick={() => setFlagshipMedia('app')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                  flagshipMedia === 'app'
                    ? 'bg-secondary/15 border-secondary/45 text-secondary'
                    : 'bg-surface-container-low border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Mobile UI</span>
              </button>
              <button
                type="button"
                onClick={() => setFlagshipMedia('video')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                  flagshipMedia === 'video'
                    ? 'bg-secondary/15 border-secondary/45 text-secondary'
                    : 'bg-surface-container-low border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Demo Video</span>
              </button>
            </div>
          </div>

          {/* Right Column: Concise Summary & Case Study Action */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/12 text-secondary text-xs font-medium w-fit">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>2nd Position — University of Gujrat FYP Competition 2026</span>
            </div>

            <div className="space-y-2">
              <h3 className="font-heading-lg text-xl sm:text-2xl font-bold text-on-surface leading-snug">
                EcoPlugify — Smart Energy Monitoring &amp; Control System
              </h3>
              <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
                End-to-end IoT smart plug prototype built around an ESP32 microcontroller, AC relay
                actuation stage, MQTT telemetry pipeline, Node.js/MongoDB backend, and a React
                Native mobile client with Bluetooth Low Energy onboarding.
              </p>
            </div>

            <ul className="space-y-1.5 text-sm text-on-surface-variant">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-2 shrink-0" />
                <span>Real-time AC power monitoring, remote relay switching, and scheduled automations.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-2 shrink-0" />
                <span>BLE device discovery and local Wi-Fi provisioning from the mobile app.</span>
              </li>
            </ul>

            <div className="flex flex-wrap gap-1.5">
              {[
                'ESP32',
                'C++ Firmware',
                'React Native CLI',
                'MQTT / TLS',
                'Node.js',
                'MongoDB',
                'BLE',
              ].map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant/25 font-mono-code text-xs text-on-surface-variant"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSelectedProject(flagshipProject)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors cursor-pointer min-h-[44px] btn-micro"
              >
                <span>Open Full Case Study &amp; Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </article>

        {/* Curated Secondary Projects */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {featuredSecondaryProjects.map((project, idx) => (
            <ScrollReveal key={project.id} delay={idx * 0.06} className="h-full flex flex-col">
              <ProjectCard project={project} onSelect={setSelectedProject} />
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 3. IMPORTED GITHUB REPOSITORIES */}
      {(importedProjects.length > 0 || isSyncing) && (
        <section
          className="pt-10 border-t border-outline-variant/25 w-full space-y-6"
          id="github-repositories"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
                  Open-Source Archive
                </p>
                {isSyncing && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-secondary/12 text-[11px] font-medium text-secondary">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                    Syncing
                  </span>
                )}
              </div>
              <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
                Imported GitHub Repositories
              </h2>
            </div>

            {/* Domain Filter Pills */}
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter repositories by domain">
              {REPO_FILTERS.map((filter) => {
                const active = repoFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setRepoFilter(filter.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-secondary text-on-secondary font-semibold'
                        : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredImportedRepos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredImportedRepos.map((project, idx) => (
                <ScrollReveal
                  key={project.id}
                  delay={Math.min(idx * 0.04, 0.16)}
                  className="h-full flex flex-col"
                >
                  <ProjectCard project={project} onSelect={setSelectedProject} />
                </ScrollReveal>
              ))}
            </div>
          ) : isSyncing && importedProjects.length === 0 ? (
            <div
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
              aria-label="Loading imported repositories"
            >
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="bg-surface-container p-5 rounded-2xl border border-outline-variant/25 flex flex-col gap-4"
                >
                  <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-surface-container-lowest">
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-container-highest/40 to-transparent animate-shimmer" />
                  </div>
                  <div className="h-4 w-28 rounded bg-surface-container-high animate-pulse" />
                  <div className="h-6 w-2/3 rounded bg-surface-container-high animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-surface-container p-8 border border-outline-variant/25 text-center text-sm text-on-surface-variant">
              No repositories match this category yet.
            </div>
          )}
        </section>
      )}

      {/* 4. COMPACT CONTACT CTA */}
      <ScrollReveal>
        <section className="w-full">
          <div className="bg-surface-container rounded-2xl p-6 sm:p-8 border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-1">
              <h2 className="font-heading-lg text-xl sm:text-2xl font-bold text-on-surface">
                Interested in collaborating on a project?
              </h2>
              <p className="text-sm text-on-surface-variant">
                Available for full-stack web, mobile, and embedded IoT engineering work.
              </p>
            </div>
            <Link
              to="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors min-h-[44px] shrink-0 btn-micro"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Me</span>
            </Link>
          </div>
        </section>
      </ScrollReveal>

      {/* Deferred Case Study Modal */}
      <Suspense fallback={null}>
        {selectedProject && (
          <CaseStudyModal
            project={selectedProject}
            onClose={() => setSelectedProject(null)}
          />
        )}
      </Suspense>
    </div>
  );
};

export default ProjectsPage;
