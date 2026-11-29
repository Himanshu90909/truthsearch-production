import { useMemo, useState } from "react";
import { ArrowUpRight, Network } from "lucide-react";
import type { ResearchGraph as ResearchGraphData, ResearchGraphNode } from "@shared/researchGraph";

type Point = { x: number; y: number; width: number; height: number };

const layerTitles = ["Question", "Search plan", "Sources", "Evidence & claims", "Model / vision", "Synthesis", "Answer"];
const layerByKind: Record<ResearchGraphNode["kind"], number> = {
  question: 0,
  document: 0,
  query: 1,
  search_provider: 1,
  browser: 1,
  source: 2,
  evidence: 3,
  claim: 3,
  conflict: 3,
  image_analysis: 4,
  model: 4,
  synthesis: 5,
  answer: 6,
  image_generation: 5,
};

function short(text: string, max = 24) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export default function ResearchGraph({ graph }: { graph?: ResearchGraphData | null }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { positions, width, height, layers, nodeMap } = useMemo(() => {
    const nodes = graph?.nodes || [];
    const grouped = layerTitles.map(() => [] as ResearchGraphNode[]);
    nodes.forEach((node) => grouped[layerByKind[node.kind] || 0]?.push(node));
    const points = new Map<string, Point>();
    const cardWidth = 178;
    const cardHeight = 62;
    const colGap = 218;
    const rowGap = 82;
    grouped.forEach((items, column) => items.forEach((node, row) => {
      points.set(node.id, { x: 22 + column * colGap, y: 48 + row * rowGap, width: cardWidth, height: cardHeight });
    }));
    const maxRows = Math.max(1, ...grouped.map((items) => items.length));
    return {
      positions: points,
      width: 40 + layerTitles.length * colGap,
      height: Math.max(300, 60 + maxRows * rowGap),
      layers: grouped,
      nodeMap: new Map(nodes.map((node) => [node.id, node])),
    };
  }, [graph]);

  if (!graph?.nodes?.length) return null;
  const selected = (selectedId && nodeMap.get(selectedId)) || graph.nodes[0];
  const connectedEdges = graph.edges.filter((edge) => edge.from === selected?.id || edge.to === selected?.id);
  const highlighted = new Set(connectedEdges.map((edge) => `${edge.from}|${edge.to}|${edge.relation}`));
  const statusClass = (status: ResearchGraphNode["status"]) => status.replace(/_/g, "-");

  return <section className="research-graph-panel" aria-label="Research provenance graph">
    <div className="research-graph-head">
      <div><div className="eyebrow">Research graph</div><h2><Network size={18} /> Evidence topology</h2><p>Each connection records how the question, browser, sources, claims, optional model agents and final answer relate.</p></div>
      <div className="research-graph-counts"><strong>{graph.nodes.length}</strong><span>nodes</span><strong>{graph.edges.length}</strong><span>links</span></div>
    </div>
    <div className="research-graph-canvas" role="region" aria-label="Scrollable research graph. Select a node to inspect its connections." tabIndex={0}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Directed graph of research provenance">
        <defs><marker id="research-graph-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" /></marker></defs>
        {layerTitles.map((title, index) => <text key={title} x={22 + index * 218} y={24} className="research-graph-layer-label">{title}</text>)}
        {graph.edges.map((edge, index) => {
          const from = positions.get(edge.from);
          const to = positions.get(edge.to);
          if (!from || !to) return null;
          const active = highlighted.has(`${edge.from}|${edge.to}|${edge.relation}`);
          const x1 = from.x + from.width;
          const y1 = from.y + from.height / 2;
          const x2 = to.x;
          const y2 = to.y + to.height / 2;
          const curve = Math.max(24, (x2 - x1) * 0.45);
          return <path key={`${edge.from}-${edge.to}-${edge.relation}-${index}`} d={`M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`} className={`research-graph-edge ${active ? "active" : ""}`} markerEnd="url(#research-graph-arrow)"><title>{`${edge.relation}${edge.label ? `: ${edge.label}` : ""}`}</title></path>;
        })}
        {graph.nodes.map((node) => {
          const point = positions.get(node.id);
          if (!point) return null;
          const active = node.id === selected?.id;
          return <g key={node.id} className={`research-graph-node ${statusClass(node.status)} ${active ? "selected" : ""}`} role="button" tabIndex={0} aria-label={`${node.kind}: ${node.label} (${node.status})`} onClick={() => setSelectedId(node.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedId(node.id); } }}>
            <rect x={point.x} y={point.y} width={point.width} height={point.height} rx="10" />
            <circle cx={point.x + 13} cy={point.y + 15} r="4" />
            <text x={point.x + 23} y={point.y + 19} className="research-graph-node-kind">{node.kind.replace(/_/g, " ").toUpperCase()}</text>
            <text x={point.x + 12} y={point.y + 40} className="research-graph-node-label">{short(node.label)}</text>
            <text x={point.x + point.width - 10} y={point.y + 19} textAnchor="end" className="research-graph-node-status">{short(node.status.replace(/_/g, " ").toUpperCase(), 13)}</text>
            <title>{`${node.label}${node.detail ? `\n${node.detail}` : ""}`}</title>
          </g>;
        })}
      </svg>
    </div>
    {selected && <div className="research-graph-inspector">
      <div className="research-graph-inspector-title"><div><span className={`graph-status ${statusClass(selected.status)}`}>{selected.status.replace(/_/g, " ")}</span><div className="eyebrow">Selected node · {selected.kind.replace(/_/g, " ")}</div><h3>{selected.label}</h3></div>{selected.href && <a href={selected.href} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={14} /></a>}</div>
      {selected.detail && <p>{selected.detail}</p>}
      {(selected.provider || selected.model || selected.score !== undefined || selected.citation !== undefined) && <div className="research-graph-meta">{selected.provider && <span>Provider: {selected.provider}</span>}{selected.model && <span>Model: {selected.model}</span>}{selected.score !== undefined && <span>Score: {selected.score}</span>}{selected.citation !== undefined && <span>Citation: [{selected.citation}]</span>}</div>}
      <div className="research-graph-links"><strong>{connectedEdges.length} connected link{connectedEdges.length === 1 ? "" : "s"}</strong>{connectedEdges.length ? connectedEdges.slice(0, 8).map((edge, index) => { const neighbor = nodeMap.get(edge.from === selected.id ? edge.to : edge.from); return <span key={`${edge.from}-${edge.to}-${index}`}>{edge.relation.replace(/_/g, " ")} → {neighbor?.label || "unknown node"}</span>; }) : <span>No execution link: this candidate model was not selected for this run.</span>}</div>
    </div>}
    <div className="research-graph-legend"><span><i className="completed" /> completed</span><span><i className="configured" /> configured / idle</span><span><i className="failed" /> failed or unavailable</span></div>
  </section>;
}
