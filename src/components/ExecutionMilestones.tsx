import React from 'react';
import { Bot, CircuitBoard, Code2, Server, Trophy } from 'lucide-react';
import { ScrollReveal } from './ScrollReveal';

interface MilestoneItem {
  year: string;
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  icon: React.ElementType;
  highlight?: boolean;
}

const MILESTONES: MilestoneItem[] = [
  {
    year: '2022',
    title: 'Started BS Computer Science',
    subtitle: 'University of Gujrat',
    description:
      'Built a core foundation in C++, data structures, object-oriented design, relational databases, and computer networks.',
    tags: ['C++', 'Data Structures', 'SQL', 'Computer Networks'],
    icon: Code2,
  },
  {
    year: '2024 – 2025',
    title: 'Full-Stack Web & Real-Time Backends',
    subtitle: 'Web & Cloud Applications',
    description:
      'Designed production web platforms, REST and WebSocket APIs, and logistics portals using Next.js, TypeScript, Node.js, PostgreSQL, and MongoDB.',
    tags: ['Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'MongoDB'],
    icon: Server,
  },
  {
    year: '2026',
    title: 'EcoPlugify — IoT Smart Energy Prototype',
    subtitle: 'Final Year Engineering Project',
    description:
      'Engineered an ESP32-based smart plug prototype with AC relay switching, power telemetry over MQTT, BLE Wi-Fi provisioning, and a React Native companion app under Dr. Umer Shoaib.',
    tags: ['ESP32', 'Embedded C++', 'MQTT', 'BLE', 'React Native'],
    icon: CircuitBoard,
    highlight: true,
  },
  {
    year: '2026',
    title: '2nd Position — UOG FYP Competition',
    subtitle: 'Department of Computer Science',
    description:
      'Awarded 2nd Position, certificate of distinction, and cash prize at the University of Gujrat Senior FYP Exhibition for EcoPlugify.',
    tags: ['2nd Position', 'University of Gujrat', 'FYP Exhibition'],
    icon: Trophy,
    highlight: true,
  },
  {
    year: 'Present',
    title: 'Autonomous Robotics & ROS 2',
    subtitle: 'Ongoing Engineering & Research',
    description:
      'Developing ROS 2 navigation workspaces, differential-drive rover kinematics, 2D LiDAR SLAM mapping, and Gazebo simulations on Linux.',
    tags: ['ROS 2', 'Python', 'LiDAR SLAM', 'Gazebo', 'Linux'],
    icon: Bot,
  },
];

export const ExecutionMilestones: React.FC = () => {
  return (
    <section className="w-full space-y-6" aria-label="Timeline of milestones">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
          Timeline
        </p>
        <h2 className="font-heading-xl text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
          Education &amp; Key Milestones
        </h2>
      </div>

      <div className="relative pl-6 sm:pl-8 before:content-[''] before:absolute before:left-[11px] sm:before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-outline-variant/45 space-y-5">
        {MILESTONES.map((item, idx) => {
          const Icon = item.icon;
          return (
            <ScrollReveal key={`${item.year}-${item.title}`} delay={Math.min(idx * 0.05, 0.15)}>
              <div className="relative">
                {/* Timeline Node Dot */}
                <div
                  className={`absolute -left-6 sm:-left-8 top-5 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border ${
                    item.highlight
                      ? 'bg-surface-container-high border-secondary text-secondary'
                      : 'bg-surface-container border-outline-variant/50 text-on-surface-variant'
                  }`}
                  aria-hidden="true"
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>

                {/* Milestone Card */}
                <div
                  className={`p-5 sm:p-6 rounded-2xl bg-surface-container border transition-colors ${
                    item.highlight
                      ? 'border-secondary/35'
                      : 'border-outline-variant/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono-code text-xs sm:text-sm font-semibold text-secondary">
                      {item.year}
                    </span>
                    <span className="text-xs text-outline">{item.subtitle}</span>
                  </div>

                  <h3 className="font-heading-md text-lg sm:text-xl font-semibold text-on-surface">
                    {item.title}
                  </h3>

                  <p className="text-sm text-on-surface-variant leading-relaxed mt-2 max-w-3xl">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-md bg-surface-container-low border border-outline-variant/25 text-xs text-on-surface-variant"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
};

export default ExecutionMilestones;
