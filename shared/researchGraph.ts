export type ResearchGraphNodeKind =
  | "question"
  | "query"
  | "search_provider"
  | "browser"
  | "source"
  | "evidence"
  | "claim"
  | "conflict"
  | "model"
  | "image_analysis"
  | "document"
  | "synthesis"
  | "answer"
  | "image_generation";

export type ResearchGraphNodeStatus =
  | "completed"
  | "configured"
  | "idle"
  | "failed"
  | "skipped"
  | "not_configured"
  | "no_evidence"
  | "attempted"
  | "verified"
  | "partial"
  | "conflicting"
  | "insufficient";

export type ResearchGraphNode = {
  id: string;
  kind: ResearchGraphNodeKind;
  label: string;
  status: ResearchGraphNodeStatus;
  detail?: string;
  provider?: string;
  model?: string;
  href?: string;
  score?: number;
  citation?: number;
};

export type ResearchGraphEdge = {
  from: string;
  to: string;
  relation: string;
  label?: string;
};

export type ResearchGraph = {
  version: 1;
  nodes: ResearchGraphNode[];
  edges: ResearchGraphEdge[];
};
