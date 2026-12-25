/**
 * GENERATED FILE — DO NOT EDIT.
 *
 * Derived from the Cargo.toml of each crate under opentidehq/opentide/crates by `scripts/lib/crates-derive.mjs`,
 * which runs as part of `pnpm sync:content`. Every crate there without `publish = false`.
 */

/** One crate opentide publishes on crates.io, as its manifest describes it. */
export type GeneratedCrate = {
  readonly name: string;
  readonly description: string;
};

/** The opentide commit the list was read from. */
export const CRATES_SOURCE = "3970014cb4a8a2b1740442d42165215727060e86";

export const GENERATED_OPENTIDE_CRATES: readonly GeneratedCrate[] = [
  { name: "opentide", description: "The opentide Rust SDK: open a Tide workspace, validate and lint it, read its catalogue and coverage, plan a deploy, run the command line. The only opentide crate with a stability promise." },
  { name: "opentide-analysis", description: "opentide engine component: I/O-free analysis of KQL, SPL, ES|QL, EQL, Kibana KQL, Lucene, Falco, CQL, YARA, the Exabeam Query Language, YARA-L, the Datadog search syntax, S1QL, Sigma, and Tide YAML. Internal: depend on the opentide facade (its `analysis` feature)." },
  { name: "opentide-cli", description: "opentide engine component: the command line (command tree, output modes, JSON envelope, exit codes, crash handler). Internal: depend on the opentide facade (its `cli` feature)." },
  { name: "opentide-compile", description: "opentide engine component: deploy compile and plan (request bodies per platform, status strategies, rule selection). Internal: depend on the opentide facade." },
  { name: "opentide-connectors", description: "opentide engine component: the tenant connectors (one HTTP client per tenant: TLS, CA, proxy, timeouts, retries; credentials, cancellation, progress). Internal: depend on the opentide facade (its `connectors` feature)." },
  { name: "opentide-core", description: "opentide engine component: the shared I/O-free types every opentide engine crate builds on (language ids, spans, diagnostics, codes). Internal: depend on the opentide crate." },
  { name: "opentide-cql", description: "opentide engine component: I/O-free CrowdStrike Query Language (CQL) engine (Falcon LogScale, Next-Gen SIEM). Internal: depend on the opentide crate." },
  { name: "opentide-datadog", description: "opentide engine component: I/O-free Datadog log search syntax engine (Datadog Cloud SIEM). Internal: depend on the opentide crate." },
  { name: "opentide-dataset", description: "opentide engine component: the embedded datasets, compressed at build time and decoded once per process (I/O-free, pure Rust). Internal: depend on the opentide crate." },
  { name: "opentide-ecs", description: "opentide engine component: Elastic Common Schema field catalog for the Elastic query engines (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-eql", description: "opentide engine component: I/O-free EQL engine (parse, builder checks, catalog) for Elastic Security eql rules. Internal: depend on the opentide crate." },
  { name: "opentide-esql", description: "opentide engine component: I/O-free ES|QL engine (parse, catalog, diagnostics) for Elastic Security esql rules. Internal: depend on the opentide crate." },
  { name: "opentide-exabeam", description: "opentide engine component: I/O-free Exabeam Query Language engine (Exabeam New-Scale SIEM). Internal: depend on the opentide crate." },
  { name: "opentide-falco", description: "opentide engine component: I/O-free Falco rule condition engine (Sysdig Secure). Internal: depend on the opentide crate." },
  { name: "opentide-highlight", description: "opentide engine component: HighlightSpec loader, semantic tokens, and generated editor maps. Internal: depend on the opentide crate." },
  { name: "opentide-kql", description: "opentide engine component: I/O-free KQL engine (parse, HIR, catalog, profiles). Internal: depend on the opentide crate." },
  { name: "opentide-kuery", description: "opentide engine component: I/O-free Kibana Query Language (kuery) engine. Internal: depend on the opentide crate." },
  { name: "opentide-lower", description: "opentide engine component: lowers detection queries to the detection MIR (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-lsp", description: "opentide engine component: the language server (stdio LSP, one message at a time, and the opentide-lsp binary). Internal: depend on the opentide facade (its `lsp` feature)." },
  { name: "opentide-lucene", description: "opentide engine component: I/O-free Lucene query syntax engine. Internal: depend on the opentide crate." },
  { name: "opentide-mir", description: "opentide engine component: the detection MIR, the one language every detection query lowers to, proved in full (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-ocsf", description: "opentide engine component: Open Cybersecurity Schema Framework catalog (categories, classes, objects, attributes, enums) shared by the query engines (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-parse", description: "opentide engine component: the language-agnostic parsing toolkit of the pure-Rust parsers (logos token source, event parser, lossless rowan trees). Internal: depend on the opentide crate." },
  { name: "opentide-real", description: "opentide engine component: the functions of doubles that the detection MIR's proofs take as given (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-s1ql", description: "opentide engine component: I/O-free S1QL 2.0 engine (SentinelOne STAR rule bodies). Internal: depend on the opentide crate." },
  { name: "opentide-schema", description: "opentide engine component: the Tide model as Rust code (serde, garde, schemars). Internal: depend on the opentide facade." },
  { name: "opentide-schema-derive", description: "opentide engine component: #[derive(FromNode)], the structural conversion of opentide-schema's models from the YAML node tree. Internal: depend on the opentide facade." },
  { name: "opentide-semantics", description: "opentide engine component: what a detection query means, as Verus specifications (the detection MIR, specs/mir.md); a normal build erases them. Internal: depend on the opentide crate." },
  { name: "opentide-sigma", description: "opentide engine component: I/O-free Sigma engine (detection, correlation and filter documents; the standard and HarfangLab dialects). Internal: depend on the opentide crate." },
  { name: "opentide-spec", description: "opentide engine component: the ghost specifications and lemmas opentide's Verus proofs share (UTF-8 and UTF-16 lengths, splices, sorted spans); a normal build erases them. Internal: depend on the opentide crate." },
  { name: "opentide-spl", description: "opentide engine component: I/O-free SPL engine (parse, catalog, diagnostics). Internal: depend on the opentide crate." },
  { name: "opentide-unicode", description: "opentide engine component: Unicode's tables, which the detection MIR's proofs take as given (I/O-free). Internal: depend on the opentide crate." },
  { name: "opentide-workspace", description: "opentide engine component: loading a Tide workspace into one shared index (discovery, configuration, parallel parse, invalidation). Internal: depend on the opentide facade." },
  { name: "opentide-yara", description: "opentide engine component: I/O-free YARA engine (YARA-X 1.x) for HarfangLab and Bitdefender. Internal: depend on the opentide crate." },
  { name: "opentide-yaral", description: "opentide engine component: I/O-free YARA-L 2.0 engine (Google Security Operations rules and searches). Internal: depend on the opentide crate." },
  { name: "opentide-zones", description: "opentide engine component: the time zone database that the detection MIR's proofs take as given (I/O-free). Internal: depend on the opentide crate." },
];
