import { ProjectRecord } from '../models/Project.js';

/**
 * Curated flagship and core portfolio projects.
 * Their thumbnails are marked isManual: true so automated GitHub synchronization
 * never overwrites hand-picked hardware photos or showcase visuals.
 */
export const CURATED_PROJECTS: ProjectRecord[] = [
  {
    id: 'ecoplugify',
    slug: 'ecoplugify',
    title: 'EcoPlugify — Smart Energy Monitoring & Control System Using IoT',
    subtitle: 'Final Year Engineering Prototype • 2nd Position UOG 2026',
    category: 'FINAL YEAR ENGINEERING PROJECT',
    domain: 'iot_embedded',
    badge: '2nd Position — University of Gujrat FYP Competition 2026',
    period: '2026',
    supervisor: 'Dr. Umer Shoaib',
    institution: 'Department of Computer Science, University of Gujrat (Hafiz Hayat Campus)',
    achievement: '2nd Position, Final Year Project Competition 2026 (Cash Prize & Certificate Awarded)',
    summary:
      'A physical IoT smart plug prototype paired with a React Native mobile application and Node.js backend. Features remote appliance switching, AC electrical telemetry, BLE onboarding, and tariff-based cost calculation.',
    fullDescription:
      'EcoPlugify is an IoT-based smart energy monitoring and control system developed and prototyped as a final-year project at the Department of Computer Science, University of Gujrat (Hafiz Hayat Campus), under the academic supervision of Dr. Umer Shoaib. The project tackles domestic energy wastage through an end-to-end architecture: an ESP32 microcontroller with a high-voltage AC relay switching circuit, AC-to-DC internal power regulation, AC electrical telemetry sensing (evaluating HLW8012 pulse-frequency transducers and PZEM-004T transducers during development), an MQTT pub/sub telemetry bridge, a Node.js/MongoDB backend, and a custom React Native CLI mobile application with Bluetooth Low Energy (BLE) provisioning.',
    imageUrl: '/images/ecoplugify/hardware-prototype-640.webp',
    thumbnail: {
      url: '/images/ecoplugify/hardware-prototype-640.webp',
      urlLarge: '/images/ecoplugify/hardware-prototype.webp',
      fallbackStaticUrl: '/images/ecoplugify/hardware-prototype.jpg',
      source: 'manual',
      isManual: true,
      alt: 'EcoPlugify Physical Hardware Prototype Bench with ESP32 and AC Relay Circuit',
      width: 640,
      height: 480,
      aspectRatio: '16:9',
    },
    tags: [
      'ESP32 Microcontroller',
      'C++ Firmware',
      'React Native CLI',
      'MQTT Broker',
      'Node.js / Express',
      'MongoDB',
      'AC Relay Circuit',
      'BLE Provisioning',
    ],
    metrics: [
      { label: 'PROJECT TYPE', value: 'FYP Prototype' },
      { label: 'CONTROLLER', value: 'ESP32 (C++)' },
      { label: 'MOBILE CLIENT', value: 'React Native CLI' },
      { label: 'TELEMETRY', value: 'MQTT / TLS' },
    ],
    highlights: [
      'Bench-Tested Hardware Prototype: Constructed around an ESP32 NodeMCU, Songle AC relay module, transistor driver circuit (BC547/2N2222), MOV surge suppression, and acrylic-shielded switchboard plate.',
      'Custom React Native Mobile App: Built with React Native CLI (package com.ecoplugify) and NativeWind for manual appliance on/off toggling, live power display, and PKR cost estimation.',
      'BLE Provisioning Workflow: Embedded Bluetooth Low Energy discovery flow allowing users to scan nearby plugs and safely dispatch local Wi-Fi SSID and password to the ESP32.',
      'MQTT Telemetry & Scheduling: Standardized pub/sub topics (data, relay, schedule, status) over Wi-Fi, supporting scheduled on/off automations and live parameter updates.',
      'Academic Competition Honor: Won 2nd Position at the University of Gujrat Final Year Project Competition 2026, evaluated by faculty and jury panels.',
    ],
    architectureDetails: [
      'Microcontroller: ESP32 dual-core SoC running custom C++ firmware with Wi-Fi and BLE stacks.',
      'Actuation Stage: High-voltage AC relay driven via transistor switching circuit with flyback diode protection.',
      'Power & Protection: AC-to-DC step-down converter (Hi-Link module) with MOV transient suppression and fuse protection.',
      'Energy Sensing: Sensor research evaluating AC parameter acquisition (HLW8012 frequency pulse-timing and PZEM-004T module).',
      'Communication Bridge: MQTT telemetry protocol (HiveMQ Cloud broker evaluated on TLS port 8883) with topic routing.',
      'Backend & Mobile: Node.js/Express REST and MQTT services with MongoDB, paired with a React Native CLI Android application.',
    ],
    isCurated: true,
    displayOrder: 0,
  },
  {
    id: 'yexon-impex',
    slug: 'yexon-impex',
    repoFullName: 'AzizSaddique/Yexon_impex',
    repoUrl: 'https://github.com/AzizSaddique/Yexon_impex',
    title: 'Yexon Impex Platform',
    subtitle: 'Full-Stack Enterprise Logistics Telemetry Portal',
    category: 'LOGISTICS TELEMETRY',
    domain: 'fullstack_web',
    period: '2024–2025',
    summary:
      'Full-stack enterprise supply-chain management portal engineered for real-time shipment dispatch tracking, inventory synchronization, and automated customs document generation.',
    fullDescription:
      'Enterprise logistics management platform built with Next.js 14, TypeScript, PostgreSQL, and Docker. Provides real-time shipment telemetry tracking, inventory management, and automated documentation workflows for import/export operations.',
    imageUrl: '/images/workspaceImage.webp',
    thumbnail: {
      url: '/images/workspaceImage.webp',
      urlLarge: '/images/workspaceImage.webp',
      fallbackStaticUrl: '/images/workspaceImage.jpg',
      source: 'manual',
      isManual: true,
      alt: 'Yexon Impex Platform Full-Stack Engineering Workstation Visual',
      width: 640,
      height: 360,
      aspectRatio: '16:9',
    },
    demoUrl: 'https://yexonimpex.store/',
    tags: ['Next.js 14', 'TypeScript', 'PostgreSQL', 'Docker'],
    metrics: [
      { label: 'Deployment', value: 'PROD DEPLOYMENT' },
      { label: 'Architecture', value: 'Full-Stack' },
    ],
    highlights: [
      'Real-time shipment dispatch tracking with automated status alerts.',
      'Synchronized inventory management across multi-warehouse locations.',
      'Customs document generation pipeline with PDF export capabilities.',
    ],
    isCurated: true,
    displayOrder: 1,
  },
  {
    id: 'autonomous-rover',
    slug: 'autonomous-rover',
    title: 'Autonomous Navigation Rover',
    subtitle: 'Differential Drive Mobile Robotics Platform',
    category: 'ACTIVE RESEARCH // ROBOTICS',
    domain: 'robotics',
    period: 'Active',
    summary:
      'Differential drive mobile robotics platform utilizing ROS 2 nodes, 2D LiDAR point-cloud mapping, SLAM algorithms, and ultrasonic sensor array for autonomous collision avoidance.',
    fullDescription:
      'Robotics testbed designed to explore ROS 2 graph nodes, Nav2 navigation stack, 2D LiDAR point-cloud SLAM mapping, and kinematics for differential-drive ground rovers.',
    imageUrl: '/images/labImage.webp',
    thumbnail: {
      url: '/images/labImage.webp',
      urlLarge: '/images/labImage.webp',
      fallbackStaticUrl: '/images/labImage.jpg',
      source: 'manual',
      isManual: true,
      alt: 'Autonomous Navigation Rover Robotics Lab Testbed Visual',
      width: 640,
      height: 360,
      aspectRatio: '16:9',
    },
    tags: ['ROS 2 Humble', 'Python', 'LiDAR SLAM', 'Kinematics'],
    metrics: [
      { label: 'Status', value: 'R&D LAB BENCH' },
      { label: 'Stack', value: 'ROS 2 + LiDAR' },
    ],
    highlights: [
      'Differential drive kinematic modeling for obstacle-avoidance rovers.',
      '2D LiDAR SLAM mapping and path planning node integration.',
      'Ultrasonic sensor array for close-range emergency collision avoidance.',
    ],
    isCurated: true,
    displayOrder: 2,
  },
];
