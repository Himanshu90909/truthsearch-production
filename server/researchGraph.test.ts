import { afterEach, describe, expect, it, vi } from "vitest";
import { buildResearchGraph } from "./researchGraph";
import { graphModelCatalog } from "./playground";
import type { GraphModelInfo } from "./playground";

const model: GraphModelInfo = {
  id: "example/reviewer",
  label: "Reviewer Model",
  provider: "example",
  family: "Example Provider",
  note: "test only",
  reasoning: true,
  vision: false,
  image: false,
  configured: true,
};

afterEach(() => vi.unstubAllGlobals());

describe("research provenance graph", () => {
  it("connects only completed research actions and labels selected model output as unverified", () => {
    const graph = buildResearchGraph({
      question: "What does the study report about this method?",
      queries: ["study method report"],
      queryProviders: [{ query: "study method report", provider: "duckDuckGo" }],
      sources: [{ title: "Study page", url: "https://example.org/study", canonicalUrl: "https://example.org/study", domain: "example.org", qualityScore: 82, provider: "duckDuckGo" }],
      evidence: [{ claim: "The method improved recall.", quote: "The method improved recall in the reported evaluation.", url: "https://example.org/study", title: "Study page", supportScore: 76, sourceId: 0 }],
      claimStatuses: ["partial"],
      images: [{ index: 1, status: "completed", imageType: "diagram", summary: "A plotted chart", objects: ["chart (visible)"], uncertainties: ["Axis scale is unclear"], provider: "vision-provider", model: "vision-model" }],
      webResearchPerformed: true,
      candidates: [model],
      agents: [{ id: model.id, status: "completed", output: "The method may improve recall, but the sample is small." }],
      synthesis: { provider: "synthesis-provider", model: "synthesis-model" },
      answerAvailable: true,
    });
    const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
    expect(nodes.get("browser")?.status).toBe("completed");
    expect(nodes.get("claim:1")?.status).toBe("partial");
    expect(nodes.get("image:1")?.detail).toContain("Axis scale is unclear");
    expect(nodes.get(`model:${model.id}`)?.detail).toContain("not evidence");
    expect(graph.edges).toContainEqual(expect.objectContaining({ from: "evidence:1", to: `model:${model.id}`, relation: "reviewed_by_model" }));
    expect(graph.edges).toContainEqual(expect.objectContaining({ from: `model:${model.id}`, to: "synthesis", relation: "unverified_perspective" }));
    expect(nodes.get("model:synthesis")?.model).toBe("synthesis-model");
  });

  it("marks missing web evidence honestly and leaves unselected candidates idle", () => {
    const graph = buildResearchGraph({ question: "Explain a concept from this image", queries: ["concept"], webResearchPerformed: true, candidates: [model], answerAvailable: true });
    expect(graph.nodes.find((node) => node.id === "browser")?.status).toBe("no_evidence");
    expect(graph.nodes.find((node) => node.id === `model:${model.id}`)?.status).toBe("idle");
    expect(graph.nodes.find((node) => node.id === "synthesis")?.detail).toContain("No usable web evidence");
    expect(graph.edges.some((edge) => edge.from === `model:${model.id}`)).toBe(false);
  });

  it("lists catalogue metadata without provider calls or quota probes", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const catalog = graphModelCatalog();
    expect(catalog.length).toBeGreaterThan(0);
    expect(catalog.every((entry) => typeof entry.configured === "boolean")).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
