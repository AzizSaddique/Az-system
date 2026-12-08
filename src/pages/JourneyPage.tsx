import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Bot, Cpu, Mail, Radio } from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { ExecutionMilestones } from '../components/ExecutionMilestones';
import { ScrollReveal } from '../components/ScrollReveal';
import { LazyImage } from '../components/LazyImage';

const RESEARCH_INTERESTS = [
  {
    icon: Bot,
    title: 'Autonomous Navigation & SLAM',
    description:
      'Path planning, 2D LiDAR mapping, and obstacle avoidance using ROS 2 and Nav2 on Linux controllers.',
  },
  {
    icon: Cpu,
    title: 'Edge & Embedded Intelligence',
    description:
      'Running responsive sensor processing and telemetry pipelines directly on ESP32 and edge hardware.',
  },
  {
    icon: Radio,
    title: 'Connected Control Interfaces',
    description:
      'Building clean web and mobile control dashboards for real-time monitoring of physical devices.',
  },
];

export const JourneyPage: React.FC = () => {
  return (
    <div className="flex flex-col w-full gap-14 sm:gap-20 pb-6">
      {/* 1. CLEAN HEADER */}
      <header className="pt-4 sm:pt-6 max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
          Journey &amp; Education
        </p>
        <h1 className="font-display-2xl text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-on-surface leading-tight">
          Learning by <span className="text-secondary">Building.</span>
        </h1>
        <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed">
          My path from Computer Science fundamentals at the University of Gujrat to full-stack
          software, ESP32 hardware prototypes, and autonomous robotics.
        </p>
      </header>

      {/* 2. CLEAN CHRONOLOGICAL TIMELINE */}
      <ExecutionMilestones />

      {/* 3. VERIFIED ACADEMIC RECOGNITION */}
      <ScrollReveal>
        <section className="bg-surface-container rounded-2xl p-5 sm:p-7 lg:p-8 border border-outline-variant/30 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-secondary">
                <Award className="w-4 h-4" />
                <span>Academic Distinction • 2026</span>
              </div>
              <h2 className="font-heading-xl text-xl sm:text-2xl font-bold text-on-surface">
                2nd Position — University of Gujrat FYP Competition
              </h2>
            </div>
            <span className="text-xs text-outline">
              Supervised by Dr. Umer Shoaib
            </span>
          </div>

          <p className="text-sm sm:text-base text-on-surface-variant leading-relaxed max-w-3xl">
            Awarded second place across the Department of Computer Science Senior Exhibition at the
            University of Gujrat (Hafiz Hayat Campus) for designing and prototyping{' '}
            <strong className="text-on-surface font-semibold">EcoPlugify</strong>, an IoT smart
            energy monitoring and appliance control system.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant/25">
              <LazyImage
                alt="Award ceremony with supervisor Dr. Umer Shoaib at University of Gujrat"
                className="w-full h-56 sm:h-64 object-cover"
                wrapperClassName="w-full h-56 sm:h-64"
                src={PORTFOLIO_DATA.personalInfo.stageImage}
                width={600}
                height={400}
              />
              <p className="p-3 text-xs text-on-surface-variant">
                Award handover with project supervisor Dr. Umer Shoaib, Department of Computer Science.
              </p>
            </div>

            <div className="rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant/25">
              <LazyImage
                alt="University of Gujrat 2nd Position FYP award envelope at Hafiz Hayat Campus"
                className="w-full h-56 sm:h-64 object-cover"
                wrapperClassName="w-full h-56 sm:h-64"
                src={PORTFOLIO_DATA.personalInfo.campusImage}
                width={600}
                height={400}
              />
              <p className="p-3 text-xs text-on-surface-variant">
                2nd Position distinction award at Hafiz Hayat Campus, University of Gujrat.
              </p>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* 4. CURRENT TECHNICAL INTERESTS */}
      <ScrollReveal>
        <section className="space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
              What’s Next
            </p>
            <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
              Current Technical Interests
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {RESEARCH_INTERESTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 sm:p-6 rounded-2xl bg-surface-container border border-outline-variant/30 space-y-3"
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

      {/* 5. CTA */}
      <ScrollReveal>
        <section className="bg-surface-container rounded-2xl p-6 sm:p-8 border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-heading-lg text-xl sm:text-2xl font-bold text-on-surface">
              Want to see these milestones in action?
            </h2>
            <p className="text-sm text-on-surface-variant">
              Browse my projects or get in touch for engineering opportunities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <Link
              to="/projects"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-sm font-medium transition-colors min-h-[44px]"
            >
              <span>View Projects</span>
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

export default JourneyPage;
