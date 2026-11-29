import type { GraphModelInfo } from "./playground";
import type { ResearchGraph, ResearchGraphEdge, ResearchGraphNode, ResearchGraphNodeStatus } from "@shared/researchGraph";

export type GraphSourceInput = {
  title: string;
  url: string;
  canonicalUrl?: string;
  domain: string;
  qualityScore: number;
  provider: string;
};

export type GraphEvidenceInput = {
  claim: string;
  quote: string;
  url: string;
  title: string;
  supportScore: number;
  sourceId: number;
};

export type GraphConflictInput = {
  description: string;
  supporting?: Array<{ url?: string; title?: string; quote?: string }>;
  contradicting?: Array<{ url?: string; title?: string; quote?: string }>;
};

export type GraphImageInput = {
  index: number;
  status: ResearchGraphNodeStatus;
  imageType?: string;
  summary?: string;
  objects?: string[];
  visible?: string[];
  inferred?: string[];
  uncertainties?: string[];
  ocrText?: string;
  provider?: string;
  model?: string;
  note?: string;
};

export type GraphAgentInput = {
  id: string;
  status: ResearchGraphNodeStatus;
  output?: string;
  error?: string;
  latencyMs?: number;
};

export type BuildResearchGraphInput = {
  question: string;
  queries?: string[];
  queryProviders?: Array<{ query: string; provider: string }>;
  sources?: GraphSourceInput[];
  evidence?: GraphEvidenceInput[];
  claimStatuses?: string[];
  conflicts?: GraphConflictInput[];
  images?: GraphImageInput[];
  documentAttached?: boolean;
  webResearchPerformed?: boolean;
  browserDetail?: string;
  candidates?: GraphModelInfo[];
  agents?: GraphAgentInput[];
  synthesis?: { provider?: string; model?: string; provenance?: string };
  answerAvailable?: boolean;
  imageGeneration?: { provider: string; model: string; url?: string };
};

const short = (value: string, limit: number) => value.length > limit ? `${value.slice(0, limit - 1)}…` : value;

export function buildResearchGraph(input: BuildResearchGraphInput): ResearchGraph {
  const nodes: ResearchGraphNode[] = [];
  const edges: ResearchGraphEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const addNode = (node: ResearchGraphNode) => {
    if (nodeIds.has(node.id)) return;
    nodeIds.add(node.id);
    nodes.push(node);
  };
  const addEdge = (edge: ResearchGraphEdge) => {
    const key = `${edge.from}|${edge.to}|${edge.relation}`;
    if (edgeIds.has(key) || !nodeIds.has(edge.from) || !nodeIds.has(edge.to)) return;
    edgeIds.add(key);
    edges.push(edge);
  };

  addNode({ id: "question", kind: "question", label: short(input.question, 110), status: "completed", detail: input.question });
  if (input.documentAttached) {
    addNode({ id: "document", kind: "document", label: "Attached document / OCR", status: "completed", detail: "User-provided context is treated as untrusted content, not as web evidence or a citation." });
    addEdge({ from: "question", to: "document", relation: "uses_context" });
  }

  const queries = input.queries || [];
  const queryProviderMap = new Map((input.queryProviders || []).map((item) => [item.query, item.provider]));
  const providerIds = new Set<string>();
  queries.forEach((query, index) => {
    const id = `query:${index + 1}`;
    addNode({ id, kind: "query", label: short(query, 78), status: input.webResearchPerformed ? "completed" : "skipped", detail: input.webResearchPerformed ? "A bounded search query executed in the research plan." : "No external search was run for this direct-answer path." });
    addEdge({ from: "question", to: id, relation: "decomposes_into" });
    const provider = queryProviderMap.get(query);
    if (provider) {
      const providerId = `search:${provider}`;
      providerIds.add(provider);
      const sourceCount = (input.sources || []).filter((source) => source.provider === provider).length;
      addNode({ id: providerId, kind: "search_provider", label: provider, status: sourceCount ? "completed" : "attempted", detail: sourceCount ? `Associated with ${sourceCount} readable source(s).` : "The provider was planned/attempted; no readable source was mapped to it." , provider });
      addEdge({ from: id, to: providerId, relation: "searched_with" });
    }
  });
  for (const source of input.sources || []) {
    const providerId = `search:${source.provider}`;
    if (!nodeIds.has(providerId)) {
      providerIds.add(source.provider);
      addNode({ id: providerId, kind: "search_provider", label: source.provider, status: "completed", detail: "Returned at least one source in this research run.", provider: source.provider });
    }
  }
  const browserStatus: ResearchGraphNodeStatus = input.webResearchPerformed ? (input.sources?.length ? "completed" : "no_evidence") : "skipped";
  addNode({ id: "browser", kind: "browser", label: "Public-page browser", status: browserStatus, detail: input.browserDetail || (input.webResearchPerformed ? `Fetched and normalized ${input.sources?.length || 0} readable page(s); source URLs were retained.` : "Live page fetching was not used for this direct-answer path.") });
  providerIds.forEach((provider) => addEdge({ from: `search:${provider}`, to: "browser", relation: "sends_results_for_fetch" }));
  if (!providerIds.size && input.webResearchPerformed) addEdge({ from: "question", to: "browser", relation: "searches_and_fetches" });

  (input.sources || []).forEach((source, index) => {
    const id = `source:${index}`;
    addNode({ id, kind: "source", label: short(source.title || source.domain, 56), status: "completed", detail: `${source.domain} · source quality ${source.qualityScore}/100`, provider: source.provider, href: source.canonicalUrl || source.url, score: source.qualityScore });
    const providerId = `search:${source.provider}`;
    addEdge({ from: providerId, to: id, relation: "returned_source" });
    addEdge({ from: "browser", to: id, relation: "fetched_page" });
  });

  const evidence = input.evidence || [];
  evidence.forEach((item, index) => {
    const evidenceId = `evidence:${index + 1}`;
    const claimId = `claim:${index + 1}`;
    const status = (input.claimStatuses?.[index] || "partial").toLowerCase();
    addNode({ id: evidenceId, kind: "evidence", label: `Passage [${index + 1}]`, status: "completed", detail: short(item.quote, 460), citation: index + 1, score: Math.round(item.supportScore) });
    addNode({ id: claimId, kind: "claim", label: short(item.claim || `Claim ${index + 1}`, 74), status: status === "verified" || status === "partial" || status === "conflicting" || status === "insufficient" ? status as ResearchGraphNodeStatus : "attempted", detail: `Claim status: ${status}. This status describes the existing evidence-mapping heuristic; it is not a guarantee of semantic entailment.`, citation: index + 1, score: Math.round(item.supportScore) });
    const source = (input.sources || []).findIndex((candidate) => (candidate.canonicalUrl || candidate.url) === item.url || candidate.title === item.title);
    if (source >= 0) addEdge({ from: `source:${source}`, to: evidenceId, relation: "contains_passage" });
    addEdge({ from: evidenceId, to: claimId, relation: "supports_claim", label: `[${index + 1}]` });
  });

  (input.conflicts || []).forEach((conflict, index) => {
    const id = `conflict:${index + 1}`;
    addNode({ id, kind: "conflict", label: `Mixed evidence ${index + 1}`, status: "attempted", detail: conflict.description });
    for (const item of [...(conflict.supporting || []), ...(conflict.contradicting || [])]) {
      const evidenceIndex = evidence.findIndex((candidate) => candidate.quote === item.quote || (item.url && candidate.url === item.url));
      if (evidenceIndex >= 0) addEdge({ from: `claim:${evidenceIndex + 1}`, to: id, relation: "appears_in_conflict" });
    }
  });

  (input.images || []).forEach((image) => {
    const id = `image:${image.index}`;
    const detailParts = [
      image.imageType ? `Classification: ${image.imageType}.` : "",
      image.summary ? `Summary: ${image.summary}` : "",
      image.objects?.length ? `Objects: ${image.objects.join(", ")}` : "",
      image.visible?.length ? `Visible: ${image.visible.join("; ")}` : "",
      image.inferred?.length ? `Inferred (not directly visible): ${image.inferred.join("; ")}` : "",
      image.uncertainties?.length ? `Uncertainties: ${image.uncertainties.join("; ")}` : "",
      image.ocrText ? `OCR: ${image.ocrText}` : "",
      image.note || "",
    ].filter(Boolean);
    addNode({ id, kind: "image_analysis", label: image.imageType ? `Image ${image.index} · ${image.imageType}` : `Image ${image.index} analysis`, status: image.status, detail: detailParts.join("\n"), provider: image.provider, model: image.model });
    addEdge({ from: "question", to: id, relation: "analyzes_visual_context" });
  });

  const agents = new Map((input.agents || []).map((agent) => [agent.id, agent]));
  (input.candidates || []).forEach((candidate) => {
    const agent = agents.get(candidate.id);
    const status: ResearchGraphNodeStatus = agent?.status || (candidate.configured ? "idle" : "not_configured");
    const details = [candidate.note, candidate.image ? "Image-generation model; not run as a text research analyst." : "", agent?.output ? `Model perspective (not evidence): ${short(agent.output, 1100)}` : "", agent?.error || ""].filter(Boolean).join("\n");
    const id = `model:${candidate.id}`;
    addNode({ id, kind: "model", label: short(candidate.label, 52), status, detail: details || (candidate.configured ? "Credential/endpoint is configured, but this model was not selected for the run." : "Provider credential/endpoint is not configured."), provider: candidate.family, model: candidate.id });
    if (agent) {
      if (evidence.length) evidence.forEach((_, index) => addEdge({ from: `evidence:${index + 1}`, to: id, relation: "reviewed_by_model" }));
      else addEdge({ from: "question", to: id, relation: "reviewed_without_web_evidence" });
    }
  });

  if (input.synthesis?.provider || input.synthesis?.model) {
    addNode({ id: "model:synthesis", kind: "model", label: "Primary synthesis model", status: "completed", detail: "This provider/model returned the final research synthesis.", provider: input.synthesis.provider, model: input.synthesis.model });
  }
  addNode({ id: "synthesis", kind: "synthesis", label: "Citation-aware synthesis", status: "completed", detail: input.synthesis?.provenance === "model_knowledge" || !evidence.length ? "No usable web evidence was available; the answer is not web-cited. Image and document context, if present, is tracked separately." : "Combines the retrieved evidence, image classification and any explicitly selected model perspectives; citations remain tied to retrieved sources." });
  evidence.forEach((_, index) => addEdge({ from: `claim:${index + 1}`, to: "synthesis", relation: "grounds_synthesis" }));
  (input.images || []).forEach((image) => addEdge({ from: `image:${image.index}`, to: "synthesis", relation: "visual_context" }));
  (input.agents || []).filter((agent) => agent.status === "completed").forEach((agent) => addEdge({ from: `model:${agent.id}`, to: "synthesis", relation: "unverified_perspective" }));
  if (input.documentAttached) addEdge({ from: "document", to: "synthesis", relation: "rag_context_not_web_evidence" });
  if (nodeIds.has("model:synthesis")) addEdge({ from: "model:synthesis", to: "synthesis", relation: "generated_synthesis" });

  if (input.imageGeneration) {
    addNode({ id: "image-generation", kind: "image_generation", label: "Generated image", status: "completed", detail: "AI-generated image; not a source or a classification result.", provider: input.imageGeneration.provider, model: input.imageGeneration.model, href: input.imageGeneration.url });
    addEdge({ from: "question", to: "image-generation", relation: "prompted_generation" });
  }
  addNode({ id: "answer", kind: "answer", label: input.answerAvailable ? "Research answer" : "Answer pending", status: input.answerAvailable ? "completed" : "attempted", detail: input.answerAvailable ? "Answer persisted with its source/evidence plan." : "The research run has not produced a final answer yet." });
  addEdge({ from: input.imageGeneration ? "image-generation" : "synthesis", to: "answer", relation: "produces_answer" });
  return { version: 1, nodes, edges };
}
