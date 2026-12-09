import React, { useState, Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import {
  Stars,
  EmojiEvents,
  Bolt,
  SyncAlt,
  ShieldWithHeart,
  ArrowForward,
  Mail,
  Terminal,
  Code
} from '../components/Icons';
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
  { id: 'all', label: 'ALL REPOS' },
  { id: 'web', label: 'WEB & FULL-STACK' },
  { id: 'iot_robotics', label: 'IOT & ROBOTICS' },
  { id: 'data_db', label: 'DATA & DATABASES' },
  { id: 'mobile_desktop', label: 'MOBILE & DESKTOP' },
];

export const matchesFilter = (project: Project, filter: RepoFilterKey): boolean => {
  if (filter === 'all') return true;
  const domain = project.domain || 'software_engineering';
  if (filter === 'web') return domain === 'fullstack_web' || domain === 'backend_api' || domain === 'software_engineering';
  if (filter === 'iot_robotics') return domain === 'iot_embedded' || domain === 'robotics';
  if (filter === 'data_db') return domain === 'database' || domain === 'data_science';
  if (filter === 'mobile_desktop') return domain === 'mobile_app' || domain === 'ai_desktop';
  return true;
};

export const ProjectsPage: React.FC = () => {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [repoFilter, setRepoFilter] = useState<RepoFilterKey>('all');
  const { allProjects, curatedProjects, importedProjects, isSyncing } = usePortfolioProjects();

  const flagshipProject = allProjects.find((p) => p.id === 'ecoplugify') || PORTFOLIO_DATA.projects[0];
  const featuredSecondaryProjects = curatedProjects.filter((p) => p.id !== 'ecoplugify');
  const filteredImportedRepos = importedProjects.filter((p) => matchesFilter(p, repoFilter));

  return (
    <div className="flex flex-col w-full relative">
      {/* Subtle Ambient Glow */}
      <div className="absolute top-12 left-1/4 w-96 h-96 rounded-full bg-secondary/10 blur-[120px] pointer-events-none -z-10 animate-ambient-glow-1" />
      <div className="absolute top-96 right-10 w-80 h-80 rounded-full bg-tertiary-fixed-dim/10 blur-[140px] pointer-events-none -z-10 animate-ambient-glow-2" />

      {/* 1. PROJECTS HERO HEADER */}
      <section className="relative pt-6 pb-12 w-full border-b border-outline-variant/20 mb-space-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg lg:gap-space-xl items-center">
          
          {/* Left Column: Heading & Description */}
          <div className="lg:col-span-7 flex flex-col gap-space-md">
            <ScrollReveal direction="left">
              <div className="flex flex-col gap-space-md">
                <div className="inline-flex items-center gap-space-xs px-2.5 sm:px-space-sm py-1 rounded-full bg-surface-container-high w-fit max-w-full shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-secondary animate-pulse shrink-0" />
                  <span className="font-mono-label text-[10px] sm:text-mono-label text-secondary font-semibold uppercase tracking-wider truncate">
                    SYSTEMS ARCHITECTURE // PROJECTS REPOSITORY
                  </span>
                </div>

                <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl lg:text-display-2xl text-on-surface tracking-tight leading-tight">
                  Engineered Projects &amp; <span className="text-secondary">Systems Showcase</span>
                </h1>

                <p className="font-body-lg text-sm sm:text-body-lg text-on-surface-variant">
                  Comprehensive technical breakdown of embedded hardware telemetry, cloud infrastructures, cross-platform mobile software, and autonomous robotics platforms.
                </p>

                <div className="flex flex-wrap items-center gap-2 sm:gap-space-md pt-space-xs font-mono-code text-xs sm:text-[13px]">
                  <div className="px-3 sm:px-space-md py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-on-surface flex items-center gap-space-xs">
                    <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                    <span>3 MAJOR DEPLOYMENTS</span>
                  </div>
                  <div className="px-3 sm:px-space-md py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-on-surface flex items-center gap-space-xs">
                    <Code className="text-[16px] text-secondary shrink-0" />
                    <span>FULL-STACK &amp; EMBEDDED</span>
                  </div>
                  {importedProjects.length > 0 && (
                    <div className="px-3 sm:px-space-md py-1.5 rounded-lg bg-surface-container-low border border-secondary/30 text-secondary flex items-center gap-space-xs">
                      <Terminal className="text-[16px] shrink-0" />
                      <span>{importedProjects.length} GITHUB REPOS SYNCED</span>
                    </div>
                  )}
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Column: Ecoplugify Live Demo Portrait Video */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center pt-space-sm lg:pt-0">
            <ScrollReveal direction="right" delay={0.1}>
              <div className="w-full max-w-[260px] sm:max-w-[320px] rounded-2xl overflow-hidden bg-surface-container border border-outline-variant/30 shadow-2xl p-2 flex flex-col gap-2">
                <div className="flex items-center justify-between px-2 py-1 font-mono-label text-mono-label text-secondary">
                  <span className="flex items-center gap-1.5 font-bold text-xs sm:text-mono-label">
                    <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                    ECOPLUGIFY LIVE DEMO
                  </span>
                  <span className="text-outline text-[10px] sm:text-[11px]">PORTRAIT // 1080p</span>
                </div>
                <div className="relative w-full rounded-xl overflow-hidden bg-surface-container-lowest aspect-[9/16] flex items-center justify-center">
                  <video
                    src={ecoVideo}
                    poster="/images/ecoplugify/ecovideo-poster.webp"
                    controls
                    playsInline
                    preload="none"
                    className="w-full h-full object-contain rounded-xl"
                    aria-label="EcoPlugify Smart AI Energy Monitoring Live Demo Video"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>

        </div>
      </section>

      {/* 2. FLAGSHIP PROJECT: ECOPLUGIFY */}
      <section className="py-space-md w-full" id="flagship">
        <ScrollReveal>
          <div className="flex flex-col gap-space-md mb-space-lg">
            <div className="flex flex-wrap items-center justify-between gap-space-sm">
              <div className="flex items-center gap-space-xs font-mono-label text-[10px] sm:text-mono-label text-secondary uppercase tracking-widest">
                <Stars className="text-[16px]" />
                <span>FLAGSHIP ENGINEERING SHOWCASE</span>
              </div>
              <div className="px-3 sm:px-space-md py-1 rounded-full bg-secondary/10 text-secondary font-mono-label text-[10px] sm:text-mono-label font-bold flex items-center gap-space-xs shadow-sm">
                <EmojiEvents className="text-[16px]" />
                <span>2nd Position — University of Gujrat FYP Competition 2026</span>
              </div>
            </div>
            <h2 className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface">
              EcoPlugify — Smart Energy Monitoring &amp; Control System
            </h2>
            <p className="font-body-regular text-sm sm:text-body-regular text-on-surface-variant max-w-2xl">
              An IoT smart plug engineering prototype paired with a React Native mobile application and Node.js backend. Features remote appliance switching, AC electrical telemetry, BLE onboarding, and tariff-based cost calculation.
            </p>
          </div>
        </ScrollReveal>

        {/* Main Flagship Showcase Card */}
        <ScrollReveal delay={0.1}>
          <div className="bg-surface-container rounded-2xl overflow-hidden p-4 sm:p-space-lg shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center card-interactive border border-outline-variant/20 hover:border-secondary/30">
            <div className="lg:col-span-6 flex flex-col gap-space-md">
              <div className="rounded-xl overflow-hidden bg-surface-container-lowest shadow-inner relative group border border-outline-variant/20">
                <LazyImage
                  alt="EcoPlugify Physical Hardware Prototype Bench"
                  className="w-full h-64 sm:h-80 object-contain p-space-sm group-hover:scale-105 transition-transform duration-500"
                  wrapperClassName="w-full h-64 sm:h-80"
                  src="/images/ecoplugify/hardware-prototype-640.webp"
                  skeletonLabel="ECOPLUGIFY_BENCH"
                  width={600}
                  height={400}
                />
                <div className="absolute top-space-sm left-space-sm bg-surface-container-highest/90 px-space-xs py-0.5 rounded font-mono-label text-[10px] sm:text-mono-label text-secondary max-w-[calc(100%-2rem)] truncate">
                  HARDWARE PROTOTYPE // UOG FYP 2026
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1 sm:gap-space-xs text-center font-mono-code text-mono-code">
                <div className="bg-surface-container-low p-space-xs rounded-lg">
                  <div className="text-on-surface-variant text-[10px] sm:text-[11px]">CONTROLLER</div>
                  <div className="text-on-surface font-bold text-xs sm:text-mono-code">ESP32 Wi-Fi</div>
                </div>
                <div className="bg-surface-container-low p-space-xs rounded-lg">
                  <div className="text-on-surface-variant text-[10px] sm:text-[11px]">ACTUATION</div>
                  <div className="text-secondary font-bold text-xs sm:text-mono-code">Relay Switch</div>
                </div>
                <div className="bg-surface-container-low p-space-xs rounded-lg">
                  <div className="text-on-surface-variant text-[10px] sm:text-[11px]">PROTOCOL</div>
                  <div className="text-on-surface font-bold text-xs sm:text-mono-code">MQTT / TLS</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-space-md">
              <div className="space-y-space-xs">
                <span className="font-mono-label text-mono-label text-outline uppercase">CORE ARCHITECTURAL STACK</span>
                <div className="flex flex-wrap gap-1.5 sm:gap-space-xs">
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-secondary">ESP32 MCU</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">C++ Firmware</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">React Native CLI</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">MQTT Broker</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">Node.js / Express</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">MongoDB</span>
                  <span className="px-space-sm py-1 rounded bg-surface-container-highest font-mono-code text-xs sm:text-mono-code text-on-surface">BLE Provisioning</span>
                </div>
              </div>

              <div className="flex flex-col gap-space-sm text-sm sm:text-body-regular text-on-surface-variant">
                <div className="flex items-start gap-space-sm">
                  <Bolt className="text-secondary text-[20px] shrink-0 mt-0.5" />
                  <span><strong className="text-on-surface">AC Electrical Telemetry:</strong> Real-time voltage, current, and active power measurement research on connected loads.</span>
                </div>
                <div className="flex items-start gap-space-sm">
                  <SyncAlt className="text-secondary text-[20px] shrink-0 mt-0.5" />
                  <span><strong className="text-on-surface">MQTT Telemetry Pipeline:</strong> Standardized pub/sub message pipeline (data, relay, schedule, status) over local Wi-Fi.</span>
                </div>
                <div className="flex items-start gap-space-sm">
                  <ShieldWithHeart className="text-secondary text-[20px] shrink-0 mt-0.5" />
                  <span><strong className="text-on-surface">Mobile Control &amp; Provisioning:</strong> React Native CLI mobile client with Bluetooth Low Energy setup, live power meter, and PKR cost calculations.</span>
                </div>
              </div>

              <div className="pt-space-xs flex flex-wrap items-center gap-space-md">
                <button
                  onClick={() => setSelectedProject(flagshipProject)}
                  className="w-full sm:w-auto justify-center px-space-md py-space-sm rounded-lg bg-surface-container-highest hover:bg-secondary hover:text-on-secondary font-mono-code text-mono-code font-semibold text-on-surface transition-all flex items-center gap-space-xs min-h-[44px] btn-micro group"
                >
                  <span>Explore Case Study</span>
                  <ArrowForward className="text-[16px] transition-transform duration-200 group-hover:translate-x-1" />
                </button>
                <span className="font-mono-label text-[11px] sm:text-mono-label text-outline">HONORS // 2ND POSITION UOG FYP 2026</span>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 3. ECOSYSTEM REPOSITORY: OTHER NOTABLE PROJECTS */}
      <section className="py-space-xl w-full">
        <ScrollReveal>
          <div className="flex flex-col gap-space-xs mb-space-lg">
            <span className="font-mono-label text-mono-label text-secondary uppercase tracking-widest">ECOSYSTEM REPOSITORY</span>
            <h2 className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface">Engineered Systems &amp; Prototypes</h2>
          </div>
        </ScrollReveal>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
          {featuredSecondaryProjects.map((project, idx) => (
            <ScrollReveal key={project.id} delay={idx * 0.12} className="h-full flex flex-col">
              <ProjectCard project={project} onSelect={setSelectedProject} />
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 3B. IMPORTED GITHUB REPOSITORIES & AUTOMATED VISUAL INDEX */}
      {(importedProjects.length > 0 || isSyncing) && (
        <section className="py-space-lg w-full border-t border-outline-variant/20" id="github-repositories">
          <ScrollReveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-md mb-space-lg">
              <div className="flex flex-col gap-space-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono-label text-mono-label text-secondary uppercase tracking-widest">
                    GITHUB REPOSITORY ARCHIVE // AUTOMATED SYNC
                  </span>
                  {isSyncing && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-secondary/10 border border-secondary/30 font-mono-label text-[10px] text-secondary">
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                      SYNCING
                    </span>
                  )}
                </div>
                <h2 className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface">
                  Imported GitHub Repositories
                </h2>
              </div>

              {/* Domain Filters */}
              <div className="flex flex-wrap gap-1.5">
                {REPO_FILTERS.map((filter) => {
                  const active = repoFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setRepoFilter(filter.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-mono-label text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-secondary text-on-secondary font-bold shadow-sm'
                          : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>

          {filteredImportedRepos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
              {filteredImportedRepos.map((project, idx) => (
                <ScrollReveal key={project.id} delay={Math.min(idx * 0.05, 0.2)} className="h-full flex flex-col">
                  <ProjectCard project={project} onSelect={setSelectedProject} />
                </ScrollReveal>
              ))}
            </div>
          ) : isSyncing && importedProjects.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg" aria-label="Loading imported repositories">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="bg-surface-container p-4 sm:p-space-lg rounded-2xl border border-outline-variant/20 flex flex-col gap-space-md"
                >
                  <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant/20">
                    <div className="absolute inset-0 bg-tech-grid opacity-20" />
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-surface-container-highest/40 to-transparent animate-shimmer" />
                  </div>
                  <div className="h-4 w-32 rounded bg-surface-container-high animate-pulse" />
                  <div className="h-6 w-3/4 rounded bg-surface-container-high animate-pulse" />
                  <div className="flex gap-2">
                    <span className="h-5 w-16 rounded bg-surface-container-low animate-pulse" />
                    <span className="h-5 w-20 rounded bg-surface-container-low animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-surface-container p-space-lg border border-outline-variant/20 text-center font-mono-code text-sm text-on-surface-variant">
              No repositories match the selected domain filter.
            </div>
          )}
        </section>
      )}

      {/* 4. CONTACT / CALL TO ACTION */}
      <ScrollReveal>
        <section className="py-space-xl mb-12 w-full">
          <div className="bg-surface-container-lowest rounded-2xl p-5 sm:p-space-lg lg:p-space-xl shadow-xl flex flex-col items-center text-center gap-space-md relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-secondary/5 via-transparent to-transparent pointer-events-none" />
            <h2 className="font-heading-xl text-2xl sm:text-3xl lg:text-heading-xl text-on-surface max-w-2xl">
              Interested in Technical Collaboration or System Architecture?
            </h2>
            <p className="font-body-regular text-sm sm:text-body-regular text-on-surface-variant max-w-xl">
              Whether you need custom hardware integration, full-stack web platforms, or embedded telemetry solutions, let’s talk.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-space-md pt-space-sm w-full">
              <Link
                to="/contact"
                className="w-full sm:w-auto px-space-xl py-space-sm rounded-lg bg-secondary text-on-secondary font-mono-code text-mono-code font-bold hover:bg-secondary-fixed transition-transform active:scale-95 flex items-center justify-center gap-space-xs shadow-md min-h-[44px]"
              >
                <Mail className="text-[18px]" />
                <span>Get In Touch</span>
              </Link>
              <a
                href={PORTFOLIO_DATA.personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto px-space-lg py-space-sm rounded-lg bg-surface-container-high text-on-surface hover:text-secondary font-mono-code text-mono-code transition-colors flex items-center justify-center gap-space-xs min-h-[44px]"
              >
                <Terminal className="text-[18px]" />
                <span>View GitHub</span>
              </a>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Case Study Modal */}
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
