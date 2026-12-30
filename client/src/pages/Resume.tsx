import { useEffect } from "react";
import "../portfolio.css";

/**
 * Print-friendly résumé. Print to PDF from the browser (button below), which
 * keeps it in sync with the portfolio instead of drifting as a separate file.
 */
const CONTACT = {
  name: "Himanshu Suthar",
  line: "AI/ML engineer · retrieval, evaluation, applied research",
  email: "sutharindustry@gmail.com",
  github: "github.com/Himanshu90909",
  githubUrl: "https://github.com/Himanshu90909",
  linkedin: "linkedin.com/in/himanshu-suthar-99ba4537a",
  linkedinUrl: "https://www.linkedin.com/in/himanshu-suthar-99ba4537a",
  demo: "hb-virtual-assistance.web.app",
  demoUrl: "#app",
  location: "India · open to Bangalore / Chennai",
};

export default function Resume() {
  useEffect(() => {
    document.title = `${CONTACT.name} — Résumé`;
  }, []);

  return (
    <div className="rx">
      <a className="rx-back" href="/">
        ← Back to portfolio
      </a>

      <h1>{CONTACT.name}</h1>
      <p className="rx-sub">{CONTACT.line}</p>
      <div className="rx-contact">
        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        <a href={CONTACT.githubUrl}>{CONTACT.github}</a>
        <a href={CONTACT.linkedinUrl}>{CONTACT.linkedin}</a>
        <a href={CONTACT.demoUrl}>{CONTACT.demo}</a>
        <span>{CONTACT.location}</span>
      </div>

      <h2>Summary</h2>
      <p>
        B.Tech CSE (AI &amp; ML) student who designs, builds and deploys production-grade ML and AI
        systems end to end. Strongest in retrieval-augmented generation, evaluation design and
        evidence verification: I build the harness that proves a model's output before I trust it.
      </p>

      <h2>Education</h2>
      <div className="rx-item">
        <div className="rx-item-top">
          <strong>B.Tech, Computer Science &amp; Engineering (AI &amp; ML)</strong>
          <span className="rx-when">Lovely Professional University</span>
        </div>
        <p>
          Coursework and independent work in machine learning, deep learning, NLP, statistics and
          experimental design. Co-authored an IEEE-style paper for CSE276 under faculty guide
          Tanworjat Singh.
        </p>
      </div>

      <h2>Experience</h2>
      <div className="rx-item">
        <div className="rx-item-top">
          <strong>AI Summer Intern</strong>
          <em>Mirai School of Technology</em>
          <span className="rx-when">Jul 2026 – Present</span>
        </div>
        <ul>
          <li>
            Working through production-style AI/ML projects with mentors, from data preparation to
            evaluation and deployment.
          </li>
          <li>
            Shipped a working retrieval-augmented generation pipeline inside the first two weeks,
            then extended it with evaluation and citation checks.
          </li>
        </ul>
      </div>

      <h2>Selected projects</h2>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>TruthSearch</strong>
          <em>Evidence-first research workspace</em>
          <span className="rx-when">2026</span>
        </div>
        <ul>
          <li>
            Staged research agent (plan → search → fetch → rank → verify → synthesise) over 15 web,
            academic and structured-knowledge adapters, with bounded second-hop browsing.
          </li>
          <li>
            Hybrid retrieval combining BM25 and local MiniLM embeddings with reciprocal rank fusion;
            exact-provenance citation gate rejects any reference not found verbatim in the fetched
            page.
          </li>
          <li>
            Claim-level statuses (verified / partial / conflicting / insufficient) that deliberately
            avoid labelling heuristic scores as semantic verification, plus a citation-coverage audit
            on every exported report.
          </li>
          <li>
            On-device Snapdragon edition running MiniLM reranking and Llama-3.2-3B synthesis on the
            Hexagon NPU through QNN, with zero cloud calls.
          </li>
          <li>108 automated tests, strict TypeScript check, documented audit of unverified paths.</li>
        </ul>
        <div className="rx-tags">
          <span>TypeScript</span>
          <span>Python</span>
          <span>RAG</span>
          <span>BM25 + dense retrieval</span>
          <span>ONNX / QNN</span>
          <span>PostgreSQL</span>
        </div>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>Evidence Verification Platform</strong>
          <em>Claim verification research harness</em>
          <span className="rx-when">2026</span>
        </div>
        <ul>
          <li>
            Hybrid BM25 + dense retrieval, cross-encoder reranking, NLI entailment and uncertainty
            estimation over a FEVER-derived evidence corpus.
          </li>
          <li>
            Research harness kept separate from the production API so experiments are reproducible
            and comparable across runs.
          </li>
        </ul>
        <div className="rx-tags">
          <span>Python</span>
          <span>FastAPI</span>
          <span>NLI</span>
          <span>Cross-encoder rerank</span>
          <span>PostgreSQL / Prisma</span>
        </div>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>SentinelX Nexus</strong>
          <em>Multi-asset temporal intelligence engine</em>
          <span className="rx-when">2026</span>
        </div>
        <ul>
          <li>
            Leakage-audited datasets and walk-forward evaluation instead of a single random split.
          </li>
          <li>Regime detection, drift monitoring and calibrated forecasts with a full prediction audit trail.</li>
        </ul>
        <div className="rx-tags">
          <span>Python</span>
          <span>Time-series ML</span>
          <span>Calibration</span>
          <span>Drift monitoring</span>
        </div>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>Tomato OS</strong>
          <em>OpenAI-compatible multi-tenant LLM gateway</em>
          <span className="rx-when">2026</span>
        </div>
        <ul>
          <li>
            Routing, automatic fallback, circuit breaker, per-tenant budgets, semantic cache,
            guardrails, prompt registry, offline evals and async traces.
          </li>
          <li>FastAPI + PostgreSQL/pgvector + Redis + Docker, deployed and running.</li>
        </ul>
        <div className="rx-tags">
          <span>FastAPI</span>
          <span>pgvector</span>
          <span>Redis</span>
          <span>Docker</span>
        </div>
      </div>

      <h2>Technical skills</h2>
      <div className="rx-tags">
        <span>Python</span>
        <span>TypeScript / React</span>
        <span>PyTorch fundamentals</span>
        <span>Hugging Face Transformers</span>
        <span>ONNX / QNN</span>
        <span>SQL / PostgreSQL</span>
        <span>FastAPI</span>
        <span>Docker</span>
        <span>AWS Lambda / SQS</span>
        <span>RAG pipelines</span>
        <span>Eval design</span>
        <span>Statistics &amp; experimental design</span>
      </div>

      <h2>Research &amp; writing</h2>
      <div className="rx-item">
        <div className="rx-item-top">
          <strong>TruthSearch: evidence verification for retrieval-augmented answers</strong>
          <em>IEEE-style paper · CSE276 · with Omkar, guide Tanworjat Singh</em>
          <span className="rx-when">2026</span>
        </div>
      </div>

      <button className="rx-print" type="button" onClick={() => window.print()}>
        Print or save as PDF
      </button>
    </div>
  );
}
