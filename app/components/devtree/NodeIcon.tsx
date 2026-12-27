"use client";

import { memo } from "react";
import {
  Activity,
  AlertOctagon,
  Blocks,
  Bot,
  Box,
  Boxes,
  Braces,
  Bug,
  Cable,
  CheckCircle2,
  CircuitBoard,
  Cloud,
  Code2,
  Coins,
  Compass,
  Cpu,
  Database,
  Eye,
  FileCheck2,
  FileCode2,
  FileJson,
  FileSearch,
  FlaskConical,
  Gauge,
  GitBranch,
  GitMerge,
  Globe,
  HardDrive,
  Key,
  KeyRound,
  Layers,
  Lock,
  MessageSquareCode,
  Monitor,
  Network,
  Puzzle,
  Radio,
  RefreshCw,
  Route,
  ScanEye,
  SearchCheck,
  Server,
  Shapes,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  TableProperties,
  Terminal,
  TrendingUp,
  UserCheck,
  Webhook,
  Wifi,
  Workflow,
  Wrench,
  Zap,
} from "lucide-react";
import type { DevTreeCategory } from "./devTreeData";

interface NodeIconProps {
  nodeId: string;
  category: DevTreeCategory;
  className?: string;
}

/**
 * Renders crisp inline brand SVGs for programming languages & major developer tools,
 * and semantically matched Lucide icons for every other CS/engineering concept.
 */
function NodeIconComponent({
  nodeId,
  category,
  className = "h-3.5 w-3.5",
}: NodeIconProps) {
  // 1. Custom Crisp Brand Marks (Languages & Core Tech)
  switch (nodeId) {
    case "lang-c":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 2L3.5 6.8v10.4L12 22l8.5-4.8V6.8L12 2z"
            fill="#283593"
            stroke="#7986CB"
            strokeWidth="1.2"
          />
          <path
            d="M15.6 14.3a4.3 4.3 0 1 1 0-4.6l-1.9 1.1a2.2 2.2 0 1 0 0 2.4l1.9 1.1z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "lang-cpp":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 2L3.5 6.8v10.4L12 22l8.5-4.8V6.8L12 2z"
            fill="#00599C"
            stroke="#659AD2"
            strokeWidth="1.2"
          />
          <path
            d="M12.8 14.3a3.7 3.7 0 1 1 0-4.6l-1.5.9a2 2 0 1 0 0 2.8l1.5.9z"
            fill="#FFFFFF"
          />
          <path
            d="M14.8 10.6h1v1h1v1h-1v1h-1v-1h-1v-1h1v-1zm3.4 0h1v1h1v1h-1v1h-1v-1h-1v-1h1v-1z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "lang-python":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M11.9 2.5c-4.5 0-4.2 1.9-4.2 1.9v2h4.3v.6H6.1S3 6.7 3 11.4s2.7 4.5 2.7 4.5h1.6v-2.2s-.1-2.7 2.6-2.7h4.5s2.5.1 2.5-2.4V4.9s.4-2.4-5-2.4zM9.4 4.1a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z"
            fill="#3776AB"
          />
          <path
            d="M12.1 21.5c4.5 0 4.2-1.9 4.2-1.9v-2H12v-.6h5.9s3.1.3 3.1-4.4-2.7-4.5-2.7-4.5h-1.6v2.2s.1 2.7-2.6 2.7H9.6s-2.5-.1-2.5 2.4v3.7s-.4 2.4 5 2.4zm2.5-1.6a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6z"
            fill="#FFD43B"
          />
        </svg>
      );

    case "lang-java":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M10.5 3.5c1.5 1.7-1.6 3.1-.4 4.8.6.9 1.6 1.5 1 2.7"
            fill="none"
            stroke="#EA2D2E"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M13.8 4.2c1.1 1.4-1.2 2.4-.2 3.8.5.7 1.2 1.2.8 2.2"
            fill="none"
            stroke="#F89820"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M6.5 12h9.2v3.6a3.8 3.8 0 0 1-3.8 3.8h-1.6a3.8 3.8 0 0 1-3.8-3.8V12z"
            fill="#5382A1"
          />
          <path
            d="M15.7 13.1h1.5a1.9 1.9 0 0 1 0 3.8h-1.5"
            fill="none"
            stroke="#5382A1"
            strokeWidth="1.6"
          />
          <path
            d="M5.5 21h11.5"
            stroke="#F89820"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case "lang-ts-js":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="#3178C6" />
          <path
            d="M7.2 11.2h5.2v1.5h-1.8v6.1H8.9v-6.1H7.2v-1.5zm6.6 5.6c.4.4 1.1.7 1.9.7.8 0 1.2-.3 1.2-.8s-.4-.7-1.4-1c-1.4-.4-2.2-1-2.2-2.1 0-1.3 1.1-2.2 2.8-2.2 1.1 0 1.9.3 2.4.7l-.6 1.3c-.4-.3-1-.6-1.7-.6-.7 0-1.1.3-1.1.7s.4.7 1.5 1c1.4.4 2.1 1 2.1 2.2 0 1.4-1.1 2.3-3 2.3-1.2 0-2.1-.3-2.6-.8l.7-1.4z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "lang-sql":
    case "db-relational":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="6" rx="7.5" ry="3" fill="#38BDF8" />
          <path
            d="M4.5 6v5.2c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.7"
          />
          <path
            d="M4.5 11.2V17c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5.8"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="1.7"
          />
        </svg>
      );

    case "web-html":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M4 3l1.5 16.5L12 21.5l6.5-2L20 3H4z"
            fill="#E34F26"
          />
          <path
            d="M12 4.6v15.1l5.1-1.5 1.2-13.6H12z"
            fill="#EF652A"
          />
          <path
            d="M7.5 7.5h9l-.2 2H9.6l.2 2.1h6.3l-.5 5.4-3.6 1-3.6-1-.2-2.6h2l.1 1.2 1.7.5 1.7-.5.2-2.1H7.9l-.4-6z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case "web-css":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 6.5c-2.6 0-4.2 1.3-4.9 3.9 1-1.3 2.1-1.8 3.5-1.5.7.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.6 0 4.2-1.3 4.9-3.9-1 1.3-2.1 1.8-3.5 1.5-.7-.2-1.3-.7-1.9-1.3-1-1-2.1-2.2-4.6-2.2zM7.1 12.4c-2.6 0-4.2 1.3-4.9 3.9 1-1.3 2.1-1.8 3.5-1.5.7.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.6 0 4.2-1.3 4.9-3.9-1 1.3-2.1 1.8-3.5 1.5-.7-.2-1.3-.7-1.9-1.3-1-1-2.1-2.2-4.6-2.2z"
            fill="#38BDF8"
          />
        </svg>
      );

    case "vcs-git":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect
            x="4.2"
            y="4.2"
            width="15.6"
            height="15.6"
            rx="2.6"
            transform="rotate(45 12 12)"
            fill="#F05032"
          />
          <circle cx="12" cy="8.2" r="1.4" fill="#FFFFFF" />
          <circle cx="12" cy="15.8" r="1.4" fill="#FFFFFF" />
          <circle cx="15.5" cy="11.8" r="1.4" fill="#FFFFFF" />
          <path
            d="M12 9.6v4.8M12 9.6l2.5 1.6"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case "vcs-github":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#F1F5F9"
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.36 9.36 0 0 1 12 6.84c.85 0 1.7.12 2.5.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2z"
          />
        </svg>
      );

    case "devops-docker":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M5 10.5h2.4v2.2H5v-2.2zm3 0h2.4v2.2H8v-2.2zm3 0h2.4v2.2H11v-2.2zm3 0h2.4v2.2H14v-2.2zm-6-2.8h2.4v2.2H8V7.7zm3 0h2.4v2.2H11V7.7zm0-2.8h2.4v2.2H11V4.9z"
            fill="#2496ED"
          />
          <path
            d="M21.2 12.4c-.6-.4-1.9-.5-2.9-.2-.2-1-.9-1.8-1.6-2.2l-.3-.2-.2.3c-.4.7-.5 1.8-.1 2.6-.4.2-1.1.5-2.1.5H2.8c-.3 1.7.1 3.9 1.4 5.3 1.2 1.3 3 2 5.4 2 5.1 0 8.9-2.4 10.6-6.7.7 0 2.2 0 2.9-1.4l.1-.2-.2-.2c-.6-.3-1.2-.2-1.8.4z"
            fill="#38BDF8"
          />
        </svg>
      );

    case "cloud-vercel-edge":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 4L21 19.5H3L12 4z" fill="#F8FAFC" />
        </svg>
      );

    case "sys-linux":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="13" rx="5.6" ry="7.2" fill="#E2E8F0" />
          <path
            d="M12 4.2c-3.1 0-5 2.4-5 5.4 0 1.4.4 2.4.9 3.2.5-.8 1.2-1.2 2.1-1.2h4c.9 0 1.6.4 2.1 1.2.5-.8.9-1.8.9-3.2 0-3-1.9-5.4-5-5.4z"
            fill="#1E293B"
          />
          <circle cx="10.2" cy="8.5" r="0.9" fill="#FFFFFF" />
          <circle cx="13.8" cy="8.5" r="0.9" fill="#FFFFFF" />
          <path d="M10.4 10.4l1.6 1.2 1.6-1.2H10.4z" fill="#F59E0B" />
          <ellipse cx="9.2" cy="19.8" rx="2.3" ry="1.2" fill="#F59E0B" />
          <ellipse cx="14.8" cy="19.8" rx="2.3" ry="1.2" fill="#F59E0B" />
        </svg>
      );

    case "sys-ros":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          {[6, 12, 18].map((cy) =>
            [6, 12, 18].map((cx) => (
              <circle
                key={`${cx}-${cy}`}
                cx={cx}
                cy={cy}
                r="2"
                fill="#2DD4BF"
              />
            ))
          )}
        </svg>
      );
  }

  // 2. Semantic Lucide Icons for Specific Nodes (Categories & Concepts)
  switch (nodeId) {
    // Programming
    case "prog-languages":
      return <Code2 className={className} />;
    case "prog-oop":
      return <Box className={className} />;
    case "oop-encapsulation":
      return <Lock className={className} />;
    case "oop-abstraction":
      return <Layers className={className} />;
    case "oop-polymorphism":
      return <Shapes className={className} />;
    case "oop-inheritance":
      return <GitBranch className={className} />;
    case "prog-problem-solving":
      return <Workflow className={className} />;
    case "ps-data-structures":
      return <Network className={className} />;
    case "ps-algorithms":
      return <Workflow className={className} />;
    case "ps-big-o":
      return <Gauge className={className} />;

    // Computer Science
    case "cs-fundamentals":
      return <Cpu className={className} />;
    case "cs-os":
      return <Cpu className={className} />;
    case "cs-networks":
      return <Wifi className={className} />;
    case "cs-memory":
      return <HardDrive className={className} />;
    case "cs-databases":
      return <Database className={className} />;
    case "db-nosql":
      return <Braces className={className} />;
    case "db-indexing-tx":
      return <Zap className={className} />;
    case "cs-system-design":
      return <Share2 className={className} />;
    case "sd-scalability":
      return <TrendingUp className={className} />;
    case "sd-distributed":
      return <Share2 className={className} />;
    case "sd-api-design":
      return <Webhook className={className} />;

    // Software Development
    case "dev-architecture":
      return <Blocks className={className} />;
    case "arch-solid":
      return <Blocks className={className} />;
    case "arch-patterns":
      return <Puzzle className={className} />;
    case "arch-soc":
      return <Layers className={className} />;
    case "dev-code-quality":
      return <Sparkles className={className} />;
    case "cq-clean-code":
      return <Sparkles className={className} />;
    case "cq-debugging":
      return <Bug className={className} />;
    case "cq-refactoring":
      return <RefreshCw className={className} />;
    case "dev-testing":
      return <FlaskConical className={className} />;
    case "test-unit":
      return <FlaskConical className={className} />;
    case "test-integration":
      return <CheckCircle2 className={className} />;
    case "test-e2e":
      return <ScanEye className={className} />;

    // Web & Frontend
    case "web-core":
      return <Globe className={className} />;
    case "web-devtools":
      return <SquareTerminal className={className} />;
    case "web-rendering":
      return <Route className={className} />;
    case "web-csr":
      return <Monitor className={className} />;
    case "web-ssr":
      return <Server className={className} />;
    case "web-ssg":
      return <FileCode2 className={className} />;
    case "web-app-router":
      return <Route className={className} />;
    case "web-performance":
      return <Activity className={className} />;
    case "web-state":
      return <SlidersHorizontal className={className} />;
    case "web-seo":
      return <SearchCheck className={className} />;
    case "web-cwv":
      return <Activity className={className} />;

    // Security
    case "sec-access-control":
      return <ShieldCheck className={className} />;
    case "sec-auth":
      return <UserCheck className={className} />;
    case "sec-rls":
      return <TableProperties className={className} />;
    case "sec-session-jwt":
      return <KeyRound className={className} />;
    case "sec-secrets":
      return <Key className={className} />;
    case "sec-env-keys":
      return <Key className={className} />;
    case "sec-https-cors":
      return <ShieldCheck className={className} />;
    case "sec-vulnerabilities":
      return <ShieldAlert className={className} />;
    case "sec-sqli":
      return <ShieldAlert className={className} />;
    case "sec-xss-csrf":
      return <AlertOctagon className={className} />;
    case "sec-input-validation":
      return <FileCheck2 className={className} />;

    // AI & Modern Engineering
    case "ai-llm-integration":
      return <Radio className={className} />;
    case "ai-api-streaming":
      return <Radio className={className} />;
    case "ai-structured-outputs":
      return <FileJson className={className} />;
    case "ai-token-cost":
      return <Coins className={className} />;
    case "ai-context-arch":
      return <Boxes className={className} />;
    case "ai-prompt-eng":
      return <MessageSquareCode className={className} />;
    case "ai-rag-vector":
      return <Boxes className={className} />;
    case "ai-agentic":
      return <Bot className={className} />;
    case "ai-discipline":
      return <FileSearch className={className} />;
    case "ai-code-review":
      return <FileSearch className={className} />;
    case "ai-hallucination":
      return <Eye className={className} />;

    // Tools & Deployment
    case "tools-vcs":
      return <GitBranch className={className} />;
    case "tools-devops":
      return <GitMerge className={className} />;
    case "devops-cicd":
      return <GitMerge className={className} />;
    case "devops-logging":
      return <Activity className={className} />;
    case "tools-cloud":
      return <Cloud className={className} />;
    case "cloud-aws-azure":
      return <Cloud className={className} />;
    case "cloud-serverless":
      return <Zap className={className} />;

    // Systems & Low-Level
    case "sys-environment":
      return <Terminal className={className} />;
    case "sys-shell":
      return <SquareTerminal className={className} />;
    case "sys-robotics":
      return <CircuitBoard className={className} />;
    case "sys-embedded-c":
      return <CircuitBoard className={className} />;
    case "sys-can-bus":
      return <Cable className={className} />;
  }

  // 3. Fallback by Category (Root & Level 1 Main Branches)
  switch (category) {
    case "root":
      return <Sparkles className={className} />;
    case "programming":
      return <Code2 className={className} />;
    case "cs":
      return <Cpu className={className} />;
    case "development":
      return <Layers className={className} />;
    case "web":
      return <Globe className={className} />;
    case "security":
      return <Shield className={className} />;
    case "ai":
      return <Bot className={className} />;
    case "tools":
      return <Wrench className={className} />;
    case "systems":
      return <Terminal className={className} />;
    default:
      return <Compass className={className} />;
  }
}

export const NodeIcon = memo(NodeIconComponent);
export default NodeIcon;
