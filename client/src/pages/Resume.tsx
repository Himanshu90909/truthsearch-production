import { useEffect } from "react";
import "../portfolio.css";

/**
 * Print-friendly résumé. Everything here is verifiable in the repos linked at
 * the top, so the PDF a recruiter prints cannot drift from the live site.
 */
const CONTACT = {
  name: "Himanshu Suthar",
  line: "AI/ML engineer · LLM applications, agents and evaluation",
  email: "sutharindustry@gmail.com",
  github: "github.com/Himanshu90909",
  githubUrl: "https://github.com/Himanshu90909",
  linkedin: "linkedin.com/in/himanshu-suthar-99ba4537a",
  linkedinUrl: "https://www.linkedin.com/in/himanshu-suthar-99ba4537a",
  demo: "hb-virtual-assistance.web.app",
  demoUrl: "/",
  location: "India · open to Bangalore / Chennai",
};

const SKILLS: Array<{ group: string; items: string }> = [
  {
    group: "Languages & systems",
    items:
      "Python, TypeScript, SQL (PostgreSQL), FastAPI, Docker, Redis, pgvector, AWS Lambda / SQS",
  },
  {
    group: "ML & LLMs",
    items:
      "PyTorch, Hugging Face Transformers, ONNX / QNN, RAG, prompting, model selection, tool calling",
  },
  {
    group: "Evaluation",
    items:
      "metric and test-set design, ablations, grounding audits, benchmark reproduction",
  },
];

export default function Resume() {
  useEffect(() => {
    document.title = `${CONTACT.name} — Résumé`;
  }, []);

  return (
    <div className="rx">
      <a className="rx-back" href="/">
        ← Back to portfolio
      </a>

      <header className="rx-head">
        <h1>{CONTACT.name}</h1>
        <p className="rx-sub">{CONTACT.line}</p>
        <div className="rx-contact">
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          <a href={CONTACT.githubUrl}>{CONTACT.github}</a>
          <a href={CONTACT.linkedinUrl}>{CONTACT.linkedin}</a>
          <a href={CONTACT.demoUrl}>{CONTACT.demo}</a>
          <span>{CONTACT.location}</span>
        </div>
      </header>

      <h2>Summary</h2>
      <p>
        B.Tech CSE (AI &amp; ML) student building LLM-powered applications and agentic systems with
        evaluation built in, not bolted on. Shipped TruthSearch, a staged research agent over 15
        source adapters with hybrid retrieval and an exact-provenance citation gate, covered by 108
        automated tests. I turn a vague question into a measurable experiment: define the metric,
        build the test set, report what did not work. Seeking a 3-month AI/ML internship.
      </p>

      <h2>Education</h2>
      <div className="rx-item">
        <div className="rx-item-top">
          <strong>B.Tech, Computer Science &amp; Engineering (AI &amp; ML)</strong>
          <em>Lovely Professional University</em>
        </div>
        <p>
          Coursework: machine learning, deep learning, NLP, statistics, experimental design.
          IEEE-style paper for CSE276, faculty guide Tanworjat Singh.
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
            Build production-style AI/ML work end to end with mentors: data preparation, model and
            prompt selection, evaluation, deployment.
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
          <strong>TruthSearch — evidence-first research workspace</strong>
          <span className="rx-when">TypeScript · Python · PostgreSQL</span>
        </div>
        <ul>
          <li>
            Staged agent (plan → search → fetch → rank → verify → synthesise) across 15 web,
            academic and structured-knowledge adapters, with bounded second-hop browsing and
            per-adapter tool calls.
          </li>
          <li>
            Hybrid retrieval fusing BM25 with local MiniLM embeddings through reciprocal rank fusion;
            an exact-provenance gate rejects any citation whose passage is not found verbatim in the
            fetched page.
          </li>
          <li>
            Evaluation layer: claim-level statuses (verified / partial / conflicting / insufficient), a
            citation-coverage audit on every exported report, and a documented list of unverified
            paths instead of one accuracy number. Provenance graph links sources, passages and claims.
          </li>
          <li>
            108 automated tests and a strict TypeScript check in CI. On-device Snapdragon edition runs
            MiniLM reranking and Llama-3.2-3B synthesis on the Hexagon NPU via QNN with zero cloud calls.
          </li>
        </ul>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>Evidence Verification Platform — claim verification harness</strong>
          <span className="rx-when">Python · FastAPI · PostgreSQL</span>
        </div>
        <ul>
          <li>
            Hybrid BM25 + dense retrieval, cross-encoder reranking, NLI entailment and uncertainty
            estimation over a FEVER-derived evidence corpus.
          </li>
          <li>
            Harness kept separate from the production API so experiments stay reproducible and
            comparable run to run.
          </li>
        </ul>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>SentinelX Nexus — multi-asset temporal intelligence engine</strong>
          <span className="rx-when">Python · time-series ML</span>
        </div>
        <ul>
          <li>
            Leakage-audited datasets and walk-forward evaluation instead of a single random split;
            regime detection, drift monitoring and calibrated forecasts with a prediction audit
            trail.
          </li>
        </ul>
      </div>

      <div className="rx-item">
        <div className="rx-item-top">
          <strong>Tomato OS — OpenAI-compatible multi-tenant LLM gateway</strong>
          <span className="rx-when">FastAPI · pgvector · Redis · Docker</span>
        </div>
        <ul>
          <li>
            Routing with automatic fallback, circuit breaker, per-tenant budgets, semantic cache,
            guardrails, prompt registry, offline evals and async traces. Deployed and running.
          </li>
        </ul>
      </div>

      <h2>Publication</h2>
      <div className="rx-item">
        <div className="rx-item-top">
          <strong>
            TruthSearch: evidence verification for retrieval-augmented answers
          </strong>
          <span className="rx-when">2026</span>
        </div>
        <p>
          IEEE-style paper, CSE276, with Omkar; faculty guide Tanworjat Singh.
        </p>
      </div>

      <h2>Technical skills</h2>
      <div className="rx-skills">
        {SKILLS.map((row) => (
          <p key={row.group}>
            <strong>{row.group}:</strong> {row.items}
          </p>
        ))}
      </div>

      <button className="rx-print" type="button" onClick={() => window.print()}>
        Print or save as PDF
      </button>
    </div>
  );
}
