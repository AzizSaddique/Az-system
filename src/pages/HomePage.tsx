import React, { useState, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Code2,
  Cpu,
  Database,
  Bot,
  Mail,
  Smartphone,
} from 'lucide-react';
import { PORTFOLIO_DATA, Project } from '../data/portfolioData';
import { ScrollReveal } from '../components/ScrollReveal';
import { LazyImage } from '../components/LazyImage';
import { ProjectCard } from '../components/ProjectCard';
import { usePortfolioProjects } from '../hooks/usePortfolioProjects';

const CaseStudyModal = React.lazy(() =>
  import('../components/CaseStudyModal').then((m) => ({ default: m.CaseStudyModal }))
);

const SKILL_GROUPS = [
  {
    title: 'Frontend & Mobile',
    icon: Smartphone,
    skills: ['React', 'Next.js', 'React Native', 'TypeScript', 'Tailwind CSS'],
  },
  {
    title: 'Backend & Data',
    icon: Database,
    skills: ['Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'REST & WebSockets'],
  },
  {
    title: 'IoT & Embedded',
    icon: Cpu,
    skills: ['ESP32', 'Embedded C++', 'MQTT', 'BLE Provisioning', 'Sensor Telemetry'],
  },
  {
    title: 'Robotics & Linux',
    icon: Bot,
    skills: ['ROS 2', 'Python', 'LiDAR & SLAM', 'Gazebo Simulation', 'Linux CLI'],
  },
];

export const HomePage: React.FC = () => {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const { allProjects, curatedProjects, importedProjects } = usePortfolioProjects();
  const flagshipProject =
    allProjects.find((p) => p.id === 'ecoplugify') || PORTFOLIO_DATA.projects[0];
  const featuredSecondaryProjects = curatedProjects.filter((p) => p.id !== 'ecoplugify');

  return (
    <div className="flex flex-col w-full gap-16 sm:gap-24 pb-6 relative">
      {/* Subtle Ambient Accent */}
      <div
        className="absolute top-6 left-1/4 w-80 h-80 rounded-full bg-secondary/8 blur-[120px] pointer-events-none -z-10"
        aria-hidden="true"
      />

      {/* 1. HERO SECTION */}
      <section className="pt-4 sm:pt-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Identity, Value Proposition, and Two Clear Actions */}
          <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
            <div className="animate-hero-1 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/35 w-fit">
              <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
              <span className="text-xs font-medium text-on-surface">
                Available for Engineering Roles
              </span>
            </div>

            <div className="animate-hero-2 space-y-2.5">
              <p className="text-sm sm:text-base font-medium text-secondary tracking-wide">
                {PORTFOLIO_DATA.personalInfo.name}
              </p>
              <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl lg:text-[50px] font-bold tracking-tight text-on-surface leading-[1.12]">
                Full-Stack Developer &amp;{' '}
                <span className="text-secondary">IoT / Robotics</span> Engineer.
              </h1>
            </div>

            <p className="animate-hero-3 text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-xl">
              I build reliable web platforms, mobile apps, and connected hardware — bridging
              React, Node.js, and ESP32 firmware with real-world sensing and ROS 2 robotics.
            </p>

            {/* Primary Actions: View Projects & Contact Me */}
            <div className="animate-hero-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                to="/projects"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm sm:text-base shadow-md transition-colors min-h-[46px] btn-micro"
              >
                <span>View Projects</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/40 text-on-surface font-medium text-sm sm:text-base transition-colors min-h-[46px] btn-micro"
              >
                <span>Contact Me</span>
              </Link>
            </div>

            {/* Compact Verified Links & Education */}
            <div className="animate-hero-4 flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm text-on-surface-variant">
              <a
                href={PORTFOLIO_DATA.personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-secondary transition-colors font-medium"
              >
                <Code2 className="w-4 h-4 text-secondary" />
                <span>GitHub</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
              </a>
              <a
                href={PORTFOLIO_DATA.personalInfo.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-secondary transition-colors font-medium"
              >
                <span>LinkedIn</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
              </a>
              <span className="text-outline hidden sm:inline">•</span>
              <span className="text-outline">
                BS Computer Science, University of Gujrat
              </span>
            </div>
          </div>

          {/* Right Column: Clean Personal Portrait */}
          <div className="animate-hero-portrait lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[340px] sm:max-w-[380px] rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/35 shadow-2xl aspect-[4/5]">
              <picture>
                <source
                  type="image/webp"
                  srcSet="/images/heroPortrait-360.webp 360w, /images/heroPortrait-448.webp 448w, /images/heroPortrait.webp 512w"
                  sizes="(max-width: 640px) 340px, 380px"
                />
                <img
                  alt="Muhammad Aziz Saddique"
                  className="w-full h-full object-cover object-top"
                  src="/images/heroPortrait-448.webp"
                  loading="eager"
                  decoding="async"
                  width={380}
                  height={475}
                />
              </picture>
              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#070d13] via-[#070d13]/85 to-transparent">
                <p className="text-sm font-semibold text-white">
                  {PORTFOLIO_DATA.personalInfo.name}
                </p>
                <p className="text-xs text-secondary font-medium mt-0.5 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>2nd Position — UOG FYP Competition 2026</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SELECTED PROJECTS */}
      <section className="w-full space-y-6" id="featured-project">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Selected Work
            </p>
            <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              Featured Projects
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium">
            {importedProjects.length > 0 ? (
              <Link
                to="/projects#github-repositories"
                className="inline-flex items-center gap-1.5 text-secondary hover:underline"
              >
                <span>Explore All GitHub Repositories ({importedProjects.length})</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 text-secondary hover:underline"
              >
                <span>View All Projects</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Flagship Card: EcoPlugify */}
        <ScrollReveal>
          <article className="bg-surface-container rounded-2xl p-4 sm:p-6 lg:p-7 border border-outline-variant/30 card-interactive grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-6">
              <div
                onClick={() => setSelectedProject(flagshipProject)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedProject(flagshipProject);
                  }
                }}
                aria-label="Open EcoPlugify case study"
                className="rounded-xl overflow-hidden bg-surface-container-lowest border border-outline-variant/25 relative cursor-pointer group"
              >
                <LazyImage
                  alt="EcoPlugify physical hardware prototype"
                  className="w-full h-56 sm:h-72 object-contain p-3 group-hover:scale-[1.02] transition-transform duration-300"
                  wrapperClassName="w-full h-56 sm:h-72"
                  src="/images/ecoplugify/hardware-prototype-640.webp"
                  width={640}
                  height={480}
                />
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-md bg-[#070d13]/85 border border-secondary/35 text-secondary text-[11px] font-medium">
                  Hardware Prototype
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/12 text-secondary text-xs font-medium w-fit">
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>2nd Position — University of Gujrat FYP 2026</span>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading-lg text-xl sm:text-2xl font-bold text-on-surface leading-snug">
                  EcoPlugify — Smart Energy Monitoring &amp; Control
                </h3>
                <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
                  An ESP32 smart plug prototype paired with a React Native mobile app and Node.js
                  backend for remote appliance switching, live AC power telemetry over MQTT, BLE
                  Wi-Fi onboarding, and PKR tariff estimation.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'ESP32',
                  'C++ Firmware',
                  'React Native',
                  'Node.js',
                  'MQTT',
                  'BLE',
                  'MongoDB',
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant/25 font-mono-code text-xs text-on-surface-variant"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/25">
                <button
                  type="button"
                  onClick={() => setSelectedProject(flagshipProject)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors cursor-pointer btn-micro"
                >
                  <span>View Case Study</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <span className="inline-flex items-center gap-1.5 text-xs text-outline">
                  <Smartphone className="w-3.5 h-3.5 text-secondary" />
                  <span>Companion mobile app in active development</span>
                </span>
              </div>
            </div>
          </article>
        </ScrollReveal>

        {/* Secondary Curated Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {featuredSecondaryProjects.map((project, idx) => (
            <ScrollReveal key={project.id} delay={idx * 0.06} className="h-full flex flex-col">
              <ProjectCard project={project} onSelect={setSelectedProject} />
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 3. COMPACT SKILLS & TECHNOLOGIES */}
      <ScrollReveal>
        <section className="w-full space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Technical Stack
            </p>
            <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              Skills &amp; Technologies
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SKILL_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <div
                  key={group.title}
                  className="bg-surface-container p-5 rounded-2xl border border-outline-variant/30 flex flex-col gap-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-heading-md text-base font-semibold text-on-surface">
                      {group.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant/25 text-xs text-on-surface-variant"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 4. SHORT INTRODUCTION & CONTACT CTA */}
      <ScrollReveal>
        <section className="w-full">
          <div className="bg-surface-container rounded-2xl p-6 sm:p-8 lg:p-10 border border-outline-variant/30 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
                About &amp; Collaboration
              </p>
              <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
                Practical software that connects to the physical world.
              </h2>
              <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed">
                I graduated in Computer Science from the University of Gujrat with a focus on
                full-stack applications, ESP32 embedded firmware, and autonomous robotics with ROS
                2. I enjoy taking ideas from circuit bench prototypes all the way to clean web and
                mobile interfaces.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-sm font-medium">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-1 text-secondary hover:underline"
                >
                  <span>More about me</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/journey"
                  className="inline-flex items-center gap-1 text-on-surface-variant hover:text-on-surface"
                >
                  <span>Education &amp; timeline</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-surface-container-low rounded-xl p-5 sm:p-6 border border-outline-variant/25 flex flex-col gap-4">
              <div className="space-y-1">
                <h3 className="font-heading-md text-lg font-semibold text-on-surface">
                  Have a role or project in mind?
                </h3>
                <p className="text-xs sm:text-sm text-on-surface-variant">
                  Open to full-stack, embedded IoT, and robotics software opportunities.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  to="/contact"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors min-h-[44px] btn-micro"
                >
                  <Mail className="w-4 h-4" />
                  <span>Contact Me</span>
                </Link>
                <a
                  href={`mailto:${PORTFOLIO_DATA.personalInfo.email}`}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-medium transition-colors min-h-[44px] btn-micro"
                >
                  Email Direct
                </a>
              </div>
            </div>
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

export default HomePage;
