export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  ctaLabel?: string;
  ctaTo?: string;
}

export const PORTFOLIO_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'who-is-aziz',
    question: 'Who is Muhammad Aziz Saddique?',
    answer:
      'Muhammad Aziz Saddique is a Full-Stack and Embedded Systems Engineer based in Narowal, Punjab, Pakistan, and a Bachelor of Science in Computer Science graduate from the University of Gujrat. He builds software platforms, cross-platform mobile apps, IoT hardware prototypes, and autonomous robotics software.',
    ctaLabel: 'Read background & philosophy',
    ctaTo: '/about',
  },
  {
    id: 'specializations',
    question: 'What does he specialize in?',
    answer:
      'He specializes in bridging software engineering with physical hardware — building React and React Native applications, Node.js and Express backend services, ESP32 embedded C++ firmware with MQTT telemetry pipelines, and ROS 2 mobile robotics systems.',
    ctaLabel: 'View technical toolkit',
    ctaTo: '/about',
  },
  {
    id: 'what-is-ecoplugify',
    question: 'What is EcoPlugify?',
    answer:
      'EcoPlugify is an IoT Smart Energy Monitoring & Control System engineered by Muhammad Aziz Saddique as his Final Year Project at the University of Gujrat under Dr. Umer Shoaib. It combines an ESP32 smart plug hardware prototype (with AC relay load switching and electrical telemetry), BLE onboarding, an MQTT broker bridge, a Node.js + MongoDB backend, and a React Native CLI mobile app, earning 2nd Position in the University of Gujrat Final Year Project Competition 2026.',
    ctaLabel: 'Explore EcoPlugify showcase',
    ctaTo: '/projects#flagship',
  },
  {
    id: 'robotics-and-iot-projects',
    question: 'What robotics and IoT projects has he developed?',
    answer:
      'His verified robotics and IoT work includes EcoPlugify (ESP32 smart energy monitor and AC relay controller), an Autonomous Navigation Rover built with differential-drive kinematics, 2D LiDAR mapping, and ROS 2 path planning, plus open-source ROS 2 and Python robotics repositories synced directly from GitHub.',
    ctaLabel: 'Inspect all projects',
    ctaTo: '/projects',
  },
  {
    id: 'ros2-and-esp32',
    question: 'Does he work with ROS 2 and ESP32?',
    answer:
      'Yes. On ESP32 microcontrollers, he develops embedded C++ firmware covering AC energy telemetry, relay actuation, Wi-Fi/MQTT communication, and BLE provisioning. In robotics, he actively works with ROS 2, Python robotics nodes, 2D/3D LiDAR mapping, SLAM concepts, and Gazebo simulation.',
    ctaLabel: 'View engineering journey',
    ctaTo: '/journey',
  },
  {
    id: 'technologies-used',
    question: 'Which technologies does he use?',
    answer:
      'His core stack spans React Native (CLI & Expo), React, Next.js, TypeScript, Tailwind CSS, Node.js, Express.js, Python, MongoDB, PostgreSQL, Firebase, Socket.IO, ESP32/ESP8266 Embedded C++, MQTT, Docker, and ROS 2.',
  },
  {
    id: 'research-interests',
    question: 'What are his research interests?',
    answer:
      'His technical research focuses on real-time edge telemetry, energy optimization in smart embedded hardware, deterministic ROS 2 node communication over DDS, LiDAR sensor fusion and SLAM mapping, mobile robot kinematics, and connecting cloud intelligence directly to physical actuators.',
  },
  {
    id: 'how-to-collaborate',
    question: 'How can clients collaborate with him?',
    answer:
      'Teams, founders, and recruiters can reach out directly via the portfolio Contact page (with scoped project intake for full-stack/mobile engineering, IoT & embedded prototyping, or robotics engineering), email azizsaddiquesaddique@gmail.com, or connect via GitHub (@AzizSaddique) and LinkedIn.',
    ctaLabel: 'Open contact dispatch',
    ctaTo: '/contact',
  },
];
