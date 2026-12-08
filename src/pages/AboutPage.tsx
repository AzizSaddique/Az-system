import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Code2, Cpu, FileText, Mail } from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { ScrollReveal } from '../components/ScrollReveal';
import { LazyImage } from '../components/LazyImage';
import resumePdf from '../assets/M.AZIZ SADDQIUE CV.pdf';

const FOCUS_AREAS = [
  {
    title: 'Full-Stack & Mobile Software',
    tag: 'Web & Mobile',
    image: PORTFOLIO_DATA.personalInfo.workspaceImage,
    alt: 'Full-stack web and mobile workspace',
    description:
      'React, Next.js, and React Native applications backed by Node.js, Express, PostgreSQL, and MongoDB APIs built for speed and maintainability.',
  },
  {
    title: 'Embedded Systems & IoT',
    tag: 'Connected Hardware',
    image: PORTFOLIO_DATA.personalInfo.ecoPlugifyHardwareViews,
    alt: 'EcoPlugify ESP32 embedded hardware prototype',
    description:
      'ESP32 C++ firmware integrating power sensors, relay switching circuits, BLE provisioning, and low-latency MQTT telemetry pipelines.',
  },
  {
    title: 'Robotics & ROS 2',
    tag: 'Autonomous Systems',
    image: PORTFOLIO_DATA.personalInfo.labImage,
    alt: 'Robotics and ROS 2 development workbench',
    description:
      'Exploring ROS 2 node graphs, differential-drive kinematics, 2D LiDAR SLAM mapping, and Gazebo simulation on Linux.',
  },
];

const PRINCIPLES = [
  {
    icon: Code2,
    title: 'End-to-End Ownership',
    description:
      'I learn best by shipping complete systems — from microcontroller pin assignments and database schemas up to the final mobile screen.',
  },
  {
    icon: Cpu,
    title: 'Hardware-Aware Software',
    description:
      'Writing software for physical devices demands attention to latency, unreliable networks, safe boot states, and clear operator feedback.',
  },
  {
    icon: Bot,
    title: 'Continuous Progression',
    description:
      'Building on my Computer Science foundation, I am steadily advancing into ROS 2, embedded Linux, and autonomous mobile robotics.',
  },
];

export const AboutPage: React.FC = () => {
  return (
    <div className="flex flex-col w-full gap-14 sm:gap-20 pb-6 text-on-surface">
      {/* 1. HEADER & PERSONAL STORY */}
      <section className="pt-4 sm:pt-6 space-y-8">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            About Me
          </p>
          <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-on-surface leading-tight">
            Bridging clean software with <span className="text-secondary">physical hardware.</span>
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Portrait Card */}
          <div className="lg:col-span-5">
            <div className="bg-surface-container rounded-2xl p-3 sm:p-4 border border-outline-variant/30 space-y-3">
              <div className="relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-surface-container-low">
                <LazyImage
                  alt="Muhammad Aziz Saddique"
                  className="w-full h-full object-cover object-top"
                  wrapperClassName="w-full h-full"
                  src={PORTFOLIO_DATA.personalInfo.heroPortrait}
                  priority
                  width={448}
                  height={560}
                />
              </div>
              <div className="px-1 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    {PORTFOLIO_DATA.personalInfo.name}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {PORTFOLIO_DATA.personalInfo.location}
                  </p>
                </div>
                <a
                  href={resumePdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-secondary hover:text-on-secondary text-xs font-medium text-on-surface transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </a>
              </div>
            </div>
          </div>

          {/* Concise Narrative & Key Facts */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-surface-container rounded-2xl p-5 sm:p-7 border border-outline-variant/30 space-y-4 text-sm sm:text-base text-on-surface-variant leading-relaxed">
              <p>
                I’m a <strong className="text-on-surface font-semibold">Computer Science graduate</strong>{' '}
                from the <strong className="text-on-surface font-semibold">University of Gujrat</strong>{' '}
                with a practical focus on full-stack development, embedded IoT systems, and
                robotics software.
              </p>
              <p>
                While my degree grounded me in algorithms, data structures, and backend engineering,
                I was always drawn to how software interacts with the real world. That curiosity led
                me to build <strong className="text-secondary font-semibold">EcoPlugify</strong> — a
                bench-tested ESP32 smart energy monitor and React Native mobile app that earned{' '}
                <strong className="text-on-surface font-semibold">2nd Position</strong> in the
                University of Gujrat Final Year Project Competition 2026 under Dr. Umer Shoaib.
              </p>
              <p>
                Today, alongside full-stack web and mobile engineering, I am deepening my hands-on
                work in <strong className="text-on-surface font-semibold">ROS 2, Linux, and mobile robot navigation</strong>,
                aiming to build dependable software for connected devices and autonomous machines.
              </p>
            </div>

            {/* Compact Facts Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/25">
                <p className="text-[11px] uppercase tracking-wider text-outline">Education</p>
                <p className="text-sm font-semibold text-on-surface mt-1">BS Computer Science</p>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/25">
                <p className="text-[11px] uppercase tracking-wider text-outline">University</p>
                <p className="text-sm font-semibold text-on-surface mt-1">Univ. of Gujrat</p>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/25">
                <p className="text-[11px] uppercase tracking-wider text-outline">Recognition</p>
                <p className="text-sm font-semibold text-secondary mt-1">2nd Place FYP ’26</p>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/25">
                <p className="text-[11px] uppercase tracking-wider text-outline">Current Focus</p>
                <p className="text-sm font-semibold text-on-surface mt-1">Full-Stack &amp; ROS 2</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. WHAT I BUILD */}
      <ScrollReveal>
        <section className="space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Core Domains
            </p>
            <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              What I Work On
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FOCUS_AREAS.map((area) => (
              <div
                key={area.title}
                className="flex flex-col bg-surface-container rounded-2xl overflow-hidden border border-outline-variant/30 card-interactive h-full"
              >
                <div className="relative h-44 bg-surface-container-low overflow-hidden">
                  <img
                    className="w-full h-full object-cover"
                    alt={area.alt}
                    src={area.image}
                    loading="lazy"
                    decoding="async"
                    width={400}
                    height={240}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-md bg-[#070d13]/80 border border-secondary/35 text-secondary text-[11px] font-medium">
                    {area.tag}
                  </span>
                </div>
                <div className="p-5 flex flex-col gap-2 flex-1">
                  <h3 className="font-heading-md text-lg font-semibold text-on-surface">
                    {area.title}
                  </h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {area.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* 3. ENGINEERING APPROACH */}
      <ScrollReveal>
        <section className="space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Approach
            </p>
            <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              How I Approach Engineering
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 sm:p-6 bg-surface-container rounded-2xl border border-outline-variant/30 space-y-3"
                >
                  <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="font-heading-md text-lg font-semibold text-on-surface">
                    {item.title}
                  </h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 4. NEXT STEP CTA */}
      <ScrollReveal>
        <section className="bg-surface-container rounded-2xl p-6 sm:p-8 border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-heading-lg text-xl sm:text-2xl font-bold text-on-surface">
              Explore my timeline or get in touch
            </h2>
            <p className="text-sm text-on-surface-variant">
              See my academic milestones or reach out directly regarding engineering roles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <Link
              to="/journey"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-medium transition-colors min-h-[44px]"
            >
              <span>View Journey</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-fixed text-on-secondary font-semibold text-sm transition-colors min-h-[44px] btn-micro"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Me</span>
            </Link>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
};

export default AboutPage;
