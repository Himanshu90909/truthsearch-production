import { useEffect } from "react";
import "../portfolio.css";

/**
 * Candidate-facing landing page.
 *
 * The URL a recruiter opens should introduce the person, not only the product.
 * Everything below is factual and linkable: repo counts, test counts and the
 * architecture claims are taken from the TruthSearch repository itself
 * (README.md, TEST_REPORT.md, ARCHITECTURE.md, server/providers/registry.ts).
 *
 * Only two values below need to stay accurate over time: PROFILE and the repo
 * links in WORK.
 */
const PROFILE = {
  name: "Himanshu Suthar",
  initials: "HS",
  role: "AI/ML engineer · retrieval, evaluation, applied research",
  degree: "B.Tech CSE (AI & ML), Lovely Professional University",
  location: "India · open to Bangalore and Chennai",
  email: "sutharindustry@gmail.com",
  github: "https://github.com/Himanshu90909",
  linkedin: "https://www.linkedin.com/in/himanshu-suthar-99ba4537a",
  demo: "#app",
};

const PROOF = [
  { label: "Retrieval adapters wired into TruthSearch", value: "15" },
  { label: "Automated tests passing (tsc + vitest)", value: "108" },
  { label: "Research modes shipped to production", value: "04" },
  { label: "Public repositories on GitHub", value: "98" },
];

type Why = { tag: string; title: string; body: string };

const WHY: Why[] = [
  {
    tag: "Fraud",
    title: "Evidence verification is a fraud problem",
    body: "TruthSearch refuses to call a claim verified unless the quoted passage appears verbatim in the page it came from. Same discipline as transaction evidence: provenance first, score second. I have also worked through the ICFD-31k conversational fraud-detection benchmark.",
  },
  {
    tag: "Credit quality",
    title: "Calibration and drift, not just accuracy",
    body: "SentinelX Nexus is built around leakage-audited datasets, walk-forward evaluation, regime detection, drift monitoring and calibrated forecasts with a full prediction audit trail. Credit risk lives or dies on exactly those checks.",
  },
  {
    tag: "Seller risk",
    title: "Evaluation before deployment",
    body: "Every system I ship gets a test set, a metric and an honest failure mode. TruthSearch fails explicitly rather than fabricating a citation; SentinelX logs every prediction so a bad decision can be traced back to its inputs.",
  },
];

type Work = {
  name: string;
  role: string;
  blurb: string;
  bullets: string[];
  links: Array<{ label: string; href: string }>;
};

const WORK: Work[] = [
  {
    name: "TruthSearch",
    role: "Flagship · 2026",
    blurb:
      "An evidence-first research workspace. Ask any question, and it plans queries, retrieves live sources, fetches the pages, ranks evidence and synthesises an answer where every claim is tied to a passage you can open.",
    bullets: [
      "Hybrid retrieval: BM25 + local MiniLM embeddings fused with reciprocal rank fusion across 15 web, academic and structured-knowledge adapters, plus bounded second-hop browsing.",
      "Exact-provenance citation gate rejects any reference not found verbatim in the fetched page, then reports citation coverage on every answer.",
      "Claim-level statuses (verified / partial / conflicting / insufficient) that deliberately do not call score thresholds semantic verification.",
      "On-device Snapdragon edition: MiniLM reranking and Llama-3.2-3B synthesis on the Hexagon NPU via QNN, so questions and evidence never leave the machine.",
      "108 automated tests, strict TypeScript check, and a documented audit of what is and is not verified.",
    ],
    links: [
      { label: "Live demo", href: "#app" },
      { label: "Source", href: "https://github.com/Himanshu90909/truthsearch-production" },
    ],
  },
  {
    name: "Evidence Verification Platform",
    role: "Research · claim verification",
    blurb:
      "A research-grade claim verification service built to be reproducible rather than demoable: hybrid BM25 + dense retrieval, cross-encoder reranking, NLI entailment and uncertainty estimation over a FEVER-derived evidence corpus.",
    bullets: [
      "Separates the research harness from the production API so experiments can be re-run and compared.",
      "Cross-encoder reranking stage sits between retrieval and entailment, which is where most claim-verification error actually comes from.",
      "PostgreSQL + Prisma for evidence storage, with the corpus and metrics versioned alongside the code.",
    ],
    links: [{ label: "Source", href: "https://github.com/Himanshu90909/evidence-verification-platform" }],
  },
  {
    name: "SentinelX Nexus",
    role: "Forecasting · model risk",
    blurb:
      "A multi-asset temporal intelligence engine written as an ML engineering project, not a trading bot: the point is whether a forecast can be trusted and audited.",
    bullets: [
      "Leakage-audited datasets and walk-forward evaluation instead of a single random split.",
      "Regime detection and drift monitoring so degradation is visible before it is expensive.",
      "Calibrated forecasts with a full prediction audit trail: every number traces back to its inputs.",
    ],
    links: [{ label: "Source", href: "https://github.com/Himanshu90909/sentinelx-nexus" }],
  },
  {
    name: "Tomato OS",
    role: "Infrastructure · LLM gateway",
    blurb:
      "An OpenAI-compatible, multi-tenant LLM gateway: one endpoint in front of many providers, with the operational parts that decide whether an AI product survives contact with real traffic.",
    bullets: [
      "Routing, automatic fallback, circuit breaker, per-tenant budgets and a semantic cache.",
      "Guardrails, a prompt registry, offline evals and async traces for every request.",
      "FastAPI + PostgreSQL/pgvector + Redis + Docker, deployed and running.",
    ],
    links: [
      { label: "Live", href: "https://tomato-os.onrender.com" },
      { label: "Source", href: "https://github.com/Himanshu90909/tomato-os" },
    ],
  },
];

type MapRow = { need: string; note: string; did: string };

const MAP: MapRow[] = [
  {
    need: "LLM apps, agents, tool use, RAG, multi-agent workflows",
    note: "day-to-day",
    did: "TruthSearch runs a staged agent (plan → search → fetch → rank → verify → synthesise) where each stage is a real tool call with bounded cost, not a prompt chain. Ultra Research adds reviewer nodes and a multi-agent provenance graph.",
  },
  {
    need: "Evaluation frameworks and benchmarks",
    note: "quality, latency, cost",
    did: "A claim-status taxonomy instead of one accuracy number, a citation-coverage audit on every report, 108 automated tests, and offline evaluation harnesses in the evidence-verification and AWS retrieval projects.",
  },
  {
    need: "Applied research: reproduce papers, design ablations",
    note: "research",
    did: "Co-authored an IEEE-style paper on TruthSearch for CSE276 at LPU with Omkar (faculty guide Tanworjat Singh), covering the retrieval and verification design and the failure modes we measured.",
  },
  {
    need: "Prompting, fine-tuning and model selection trade-offs",
    note: "accuracy vs latency vs cost",
    did: "TruthSearch carries a provider chain with per-task model overrides. Hidden reasoning is off by default because it made deep research 5–8x slower and overran serverless limits; that trade-off is documented, not hidden.",
  },
  {
    need: "Python and SQL over structured and unstructured data",
    note: "data plumbing",
    did: "FastAPI services, PostgreSQL with real SQL joins (collections are aggregated server-side), Drizzle schema, and ingestion of PDF, DOCX, XLSX, CSV and image text into the retrieval corpus.",
  },
  {
    need: "Graph-based solutions: knowledge graphs, GraphRAG, graph ML",
    note: "graph",
    did: "Ultra Research builds a provenance graph where claims, passages and sources are nodes, rendered in an inspectable graph view and exported inside the report.",
  },
  {
    need: "Responsible AI: safety, robustness, privacy",
    note: "trust",
    did: "The system fails explicitly rather than inventing a citation, refuses to relabel heuristic scores as verified, defends attachments against prompt injection, and offers a fully on-device path where evidence never leaves the machine.",
  },
  {
    need: "Communicating with technical and non-technical audiences",
    note: "writing",
    did: "ARCHITECTURE.md, AUDIT_REPORT.md, SECURITY.md, TEST_REPORT.md and DEPLOYMENT_GUIDE.md ship with the repo, each stating what was verified and what was not.",
  },
];

const SKILLS = [
  "Python",
  "TypeScript / React",
  "PyTorch fundamentals",
  "Hugging Face Transformers",
  "ONNX / QNN",
  "RAG pipelines",
  "BM25 + dense retrieval",
  "Cross-encoder reranking",
  "NLI / entailment",
  "Eval design",
  "PostgreSQL / SQL",
  "FastAPI",
  "Docker",
  "AWS Lambda / SQS",
];

function Arrow() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export default function Portfolio() {
  useEffect(() => {
    document.title = `${PROFILE.name} — AI/ML engineer · retrieval, evaluation, applied research`;
  }, []);

  return (
    <div className="pf">
      <header className="pf-topbar">
        <div className="pf-wrap pf-topbar-inner">
          <a className="pf-mark" href="#top">
            <span className="dot">{PROFILE.initials}</span>
            {PROFILE.name}
          </a>
          <nav className="pf-nav" aria-label="Sections">
            <a href="#work">Work</a>
            <a href="#how">How it works</a>
            <a href="#research">Research</a>
            <a href="/resume">Résumé</a>
            <a className="pf-cta" href={PROFILE.demo}>
              Try TruthSearch <Arrow />
            </a>
          </nav>
        </div>
      </header>

      <main id="top">
        <div className="pf-wrap">
          <section className="pf-hero">
            <div>
              <span className="pf-status">
                <i /> Open to AI/ML internships · Bangalore / Chennai
              </span>
              <h1 className="pf-h1">
                I build retrieval and agent systems that <em>show their evidence</em>.
              </h1>
              <p className="pf-lede">
                {PROFILE.degree}. I care less about a demo that looks impressive and more about
                whether a system can prove what it claims, so I build the evaluation, the
                provenance trail and the failure modes alongside the model.{" "}
                <strong>TruthSearch</strong> is the result: 15 retrieval adapters, a citation gate
                that rejects anything it cannot find on the page, and an on-device edition that
                runs the whole stack on an NPU.
              </p>
              <div className="pf-actions">
                <a className="pf-btn" href={PROFILE.demo}>
                  Try the live demo <Arrow />
                </a>
                <a className="pf-btn ghost" href="/resume">
                  Résumé
                </a>
                <a className="pf-btn ghost" href={PROFILE.github}>
                  GitHub <Arrow />
                </a>
              </div>
              <div className="pf-hero-meta">
                <span>{PROFILE.location}</span>
                <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
                <a href={PROFILE.linkedin}>LinkedIn</a>
              </div>
            </div>

            <aside className="pf-card" aria-label="Evidence at a glance">
              <div className="pf-card-head">
                <span className="pf-mono">Evidence, not adjectives</span>
                <span className="pf-mono" style={{ color: "#20808d" }}>
                  verified
                </span>
              </div>
              <div className="pf-card-body">
                {PROOF.map((item) => (
                  <div className="pf-stat" key={item.label}>
                    <b>{item.label}</b>
                    <i>{item.value}</i>
                  </div>
                ))}
              </div>
              <div className="pf-card-foot">
                Counts come from the repository, not from memory: adapters registered in{" "}
                <code>server/providers</code>, tests recorded in <code>TEST_REPORT.md</code>.
              </div>
            </aside>
          </section>
        </div>

        <section className="pf-band" aria-label="Why PayPal">
          <div className="pf-wrap">
            <div className="pf-sec-head">
              <div>
                <span className="pf-mono">Where I fit</span>
                <h2>Three PayPal problems I have already been practising on</h2>
              </div>
              <p>
                The role description names fraud prevention, credit quality, seller risk and
                product recommendation. Those are evaluation and evidence problems before they
                are modelling problems, and that is the part I have spent the last year building.
              </p>
            </div>
            <div className="pf-why">
              {WHY.map((item) => (
                <article className="pf-why-card" key={item.title}>
                  <span className="pf-tag">{item.tag}</span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <div className="pf-wrap">
          <section className="pf-sec" id="work">
            <div className="pf-sec-head">
              <div>
                <span className="pf-mono">Selected work</span>
                <h2>Four systems, built end to end</h2>
              </div>
              <p>
                Each one is deployed or reproducible from source. I picked these four because they
                cover retrieval, verification, forecasting and inference infrastructure: the parts
                of an AI product that decide whether it holds up in production.
              </p>
            </div>
            <div className="pf-work">
              {WORK.map((item) => (
                <article className="pf-work-card" key={item.name}>
                  <div className="pf-work-top">
                    <h3>{item.name}</h3>
                    <span className="pf-role">{item.role}</span>
                  </div>
                  <p>{item.blurb}</p>
                  <ul className="pf-bullets">
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                  <div className="pf-links">
                    {item.links.map((link) => (
                      <a key={link.label} href={link.href} target={link.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                        {link.label}
                      </a>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="pf-sec" id="how">
            <div className="pf-sec-head">
              <div>
                <span className="pf-mono">Requirement → build</span>
                <h2>What the role asks for, and where I have done it</h2>
              </div>
              <p>
                Mapped line by line against the job description. Each row points at something in a
                repository you can open, not at a claim on a slide.
              </p>
            </div>
            <dl className="pf-map">
              {MAP.map((row) => (
                <div className="pf-map-row" key={row.need}>
                  <dt>
                    {row.need}
                    <small>{row.note}</small>
                  </dt>
                  <dd>{row.did}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="pf-sec" id="research">
            <div className="pf-sec-head">
              <div>
                <span className="pf-mono">Research &amp; writing</span>
                <h2>Paper, docs and the parts that did not work</h2>
              </div>
              <div>
                <p>
                  Co-authored an IEEE-style paper on TruthSearch for CSE276 at LPU with Omkar,
                  under faculty guide Tanworjat Singh. It covers the retrieval design, the citation
                  verification gate, and the failure modes we measured rather than the ones we
                  hoped for.
                </p>
                <p style={{ marginTop: 12 }}>
                  Alongside it, the repo carries an architecture map, a security note, a
                  deployment runbook and a test report that separates what was verified from what
                  could not be tested in the environment. Writing down the gaps is part of the work.
                </p>
                <div className="pf-tags" style={{ marginTop: 20 }}>
                  {SKILLS.map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="pf-contact" id="contact">
          <div className="pf-wrap">
            <span className="pf-mono">Contact</span>
            <h2>Looking for a 3-month AI/ML internship where evaluation matters.</h2>
            <p>
              I am available for the full internship window, based in India and happy to work from
              the Bangalore or Chennai office. The fastest way to judge me is to break the demo:
              ask TruthSearch something adversarial and check whether it says "insufficient
              evidence" instead of inventing an answer.
            </p>
            <div className="pf-actions">
              <a className="pf-btn" href={`mailto:${PROFILE.email}`}>
                Email me <Arrow />
              </a>
              <a className="pf-btn ghost" href={PROFILE.github}>
                GitHub
              </a>
              <a className="pf-btn ghost" href={PROFILE.linkedin}>
                LinkedIn
              </a>
              <a className="pf-btn ghost" href="/resume">
                Résumé
              </a>
            </div>
          </div>
        </section>

        <div className="pf-wrap">
          <footer className="pf-foot">
            <span>
              {PROFILE.name} · {PROFILE.degree}
            </span>
            <span className="spacer" />
            <a href={PROFILE.github}>GitHub</a>
            <a href={PROFILE.linkedin}>LinkedIn</a>
            <a href={`mailto:${PROFILE.email}`}>Email</a>
            <a href="#app">TruthSearch demo</a>
          </footer>
        </div>
      </main>
    </div>
  );
}
