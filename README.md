# CredLayer — Market Integrity Firewall

**Solana-native risk intelligence and market integrity infrastructure for prediction markets.**

CredLayer is designed to help prediction-market platforms identify suspicious wallet behaviour, detect potentially coordinated trading activity and assess market integrity through explainable risk intelligence and verifiable on-chain records.

Rather than relying solely on individual wallet reputation, CredLayer takes a broader approach: understanding how wallets interact with markets and identifying patterns that may indicate manipulation or abuse.

---

## Table of Contents

- [Overview](#overview)
- [The Problem](#the-problem)
- [Our Solution](#our-solution)
- [Why CredLayer Is Different](#why-credlayer-is-different)
- [Core Features](#core-features)
- [How It Works](#how-it-works)
- [System Architecture](#system-architecture)
- [Architecture Decisions](#architecture-decisions)
- [On-Chain Architecture](#on-chain-architecture)
- [Risk Intelligence Model](#risk-intelligence-model)
- [Market Integrity Workflow](#market-integrity-workflow)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Solana Deployment Information](#solana-deployment-information)
- [Security Considerations](#security-considerations)
- [Current Scope and Limitations](#current-scope-and-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Prediction markets allow participants to trade on the outcomes of real-world and digital events. As these markets grow, maintaining market integrity becomes increasingly important.

A market can experience suspicious activity involving multiple wallets, concentrated positions, unusual trading patterns or potentially coordinated participation.

Most prediction-market interfaces focus on prices, trading volume and market outcomes. However, market operators also need tools that help them understand the behaviour behind that activity.

**CredLayer aims to provide that missing risk-intelligence layer.**

It analyses observable wallet and market activity, generates explainable risk signals, and provides a mechanism for recording important assessments and alerts on Solana.

CredLayer is designed as reusable infrastructure that prediction-market applications can integrate into their existing systems.

## The Problem

Prediction markets face several market-integrity challenges.

### 1. Sybil activity

A single actor may operate multiple wallets to participate in a market as though they were independent users.

This can distort participation metrics, exploit incentives and create misleading impressions of market activity.

### 2. Coordinated trading behaviour

Multiple wallets may exhibit similar activity patterns, interact within similar time windows or participate in the same market in unusual ways.

These patterns may indicate coordinated behaviour that deserves further investigation.

### 3. Suspicious funding relationships

Wallets receiving funds from common sources or showing observable funding relationships may warrant additional scrutiny.

However, shared funding alone does not establish common ownership or malicious intent.

### 4. Unusual position concentration

A small group of wallets may control a disproportionately large share of positions on one market outcome.

This can create exposure to manipulation, unfair participation or market instability.

### 5. Limited market-integrity visibility

Market operators may have access to transaction histories and trading activity but lack a unified way to interpret suspicious behaviour.

Without explainable risk intelligence, investigating unusual activity can be difficult and time-consuming.

### The core problem

**Prediction markets need better tools to identify, investigate and respond to potentially coordinated or manipulative activity before it damages market integrity.**

---

## Our Solution

CredLayer introduces a market-integrity intelligence layer for prediction markets.

Instead of simply displaying market statistics, CredLayer examines observable wallet and market behaviour to identify patterns that may require attention.

The system is designed around five capabilities:

1. **Wallet Intelligence:** Analyse wallet behaviour and identify observable risk indicators.
2. **Market Monitoring:** Monitor market activity for unusual participation and concentration patterns.
3. **Relationship Analysis:** Identify suspicious wallet relationships using available on-chain evidence.
4. **Explainable Alerts:** Provide reasons and supporting evidence behind suspicious-activity alerts.
5. **On-Chain Verification:** Record authorised risk assessments and market-integrity decisions on Solana.

CredLayer does not automatically accuse wallets of fraud. It provides evidence-based signals that help market operators make more informed decisions.

---

## Why CredLayer Is Different

Traditional market analytics mainly answer questions such as:

- What is the current market price?
- How much trading volume exists?
- Which outcome is receiving the most attention?

CredLayer focuses on a different question:

**What is happening behind the market activity, and does it present a potential integrity risk?**

| Traditional market analytics | CredLayer |
|---|---|
| Displays market statistics | Analyses market behaviour |
| Shows trading volume | Investigates unusual activity patterns |
| Displays wallet addresses | Examines observable wallet relationships |
| Focuses on market performance | Focuses on market integrity |
| Provides activity information | Produces explainable risk signals |
| Limited risk-policy integration | Designed for verifiable risk assessments and policy checks |

The goal is not to replace existing prediction-market platforms.

The goal is to give them an additional security and intelligence layer.

---

## Core Features

### Wallet Intelligence

CredLayer is designed to analyse Solana wallet activity and generate explainable risk assessments.

Potential indicators include:

- Transaction activity patterns.
- Wallet activity concentration.
- Observable funding relationships.
- Unusual transaction behaviour.
- Repeated interactions with related accounts.

Each assessment should include:

- Wallet address.
- Risk score.
- Risk classification.
- Supporting indicators.
- Evidence reference.
- Assessment timestamp.
- Assessment version.

The initial wallet-analysis design uses the latest 50 available transactions as its analysis window.

This is a limited sample, not a complete history or proof of wallet ownership.

### Market Monitor

The Market Monitor provides an overview of monitored prediction markets.

It is designed to highlight:

- Unusual participation spikes.
- Position concentration.
- Suspicious wallet clusters.
- Unusual trading behaviour.
- Potentially coordinated activity.

### Wallet Relationship Intelligence

CredLayer examines observable relationships between wallets.

For example, it may identify:

- Common funding sources.
- Repeated transaction relationships.
- Similar activity timing.
- Connected wallet activity.

These are investigative signals, not definitive proof that multiple wallets belong to one person.

### Market Integrity Alerts

CredLayer is designed to generate structured alerts containing:

- Market identifier.
- Alert category.
- Severity.
- Relevant wallet addresses.
- Supporting evidence.
- Creation timestamp.
- Review status.

Alert statuses:

- New.
- Under Review.
- Resolved.

### On-Chain Attestations

CredLayer uses its Solana Anchor program to provide a verifiable record of authorised wallet risk assessments.

The program is designed to validate the reporting authority and store a minimal representation of the assessment.

Full transaction histories and detailed analysis reports should remain off-chain.

---

## How It Works

The high-level workflow:

1. A market operator connects to CredLayer.
2. The system receives wallet and market activity from supported data sources.
3. The risk engine evaluates observable behaviour.
4. Potentially suspicious patterns are identified.
5. Explainable risk assessments and alerts are generated.
6. An authorised reporting authority submits selected records to Solana.
7. The Anchor program validates permissions and records the information.
8. Market operators review the evidence and decide what action to take.

### System flowchart

```mermaid
flowchart TD
    A["Prediction Market Activity"] --> B["Wallet & Market Data"]
    B --> C["Risk Intelligence Engine"]
    C --> D["Behaviour Analysis"]
    D --> E["Pattern Detection"]
    E --> F["Risk Assessment"]
    F --> G["Explainable Alerts"]
    G --> H["Authorised Reporting Authority"]
    H --> I["CredLayer Anchor Program"]
    I --> J["Verified On-Chain Records"]
    J --> K["Market Operator"]
    K --> L["Review & Risk Decisions"]
```

---

## System Architecture

CredLayer separates data collection, risk analysis, application presentation and on-chain verification.

This separation is important because the Solana smart contract should not be responsible for processing large transaction histories or performing complex behavioural analysis.

### Architecture diagram

```mermaid
flowchart TB
    subgraph UI["Application Layer"]
        A["Next.js Frontend"]
        B["Solana Wallet Connection"]
        C["Market Monitor"]
        D["Wallet Intelligence"]
        E["Alert Centre"]
    end

    subgraph DATA["Data & Intelligence Layer"]
        F["Solana RPC / Market Data"]
        G["Wallet Activity Collector"]
        H["Risk Analysis Engine"]
        I["Pattern Detection"]
        J["Evidence & Report Generation"]
    end

    subgraph CHAIN["Solana Blockchain Layer"]
        K["CredLayer Anchor Program"]
        L["Platform Config PDA"]
        M["Market Account PDA"]
        N["Wallet Attestation PDA"]
        O["Market Alert PDA"]
    end

    A --> B
    A --> C
    A --> D
    A --> E

    C --> F
    D --> F
    F --> G
    G --> H
    H --> I
    I --> J

    J --> K
    K --> L
    K --> M
    K --> N
    K --> O

    K --> A
```

The diagram represents the intended complete architecture. The data and risk-engine integrations are separate from the frontend and Anchor program.

---

## Architecture Decisions

### 1. Why Next.js?

Next.js provides a modern application framework with:

- React-based user interfaces.
- TypeScript support.
- Reusable components.
- Responsive application development.
- Future server-side integration capabilities.

It allows the application to remain modular as the risk engine and blockchain integrations evolve.

### 2. Why Solana?

CredLayer is built with a Solana-first approach.

Solana provides:

- Publicly verifiable transaction records.
- Wallet-based application interaction.
- Program-derived accounts.
- Efficient on-chain state management.
- A composable environment for other Solana applications.

### 3. Why Anchor and Rust?

Anchor simplifies Solana program development while providing useful account constraints, instruction structures and IDL generation.

Rust provides the foundation for implementing the program's access controls, account validation and state transitions.

### 4. Why off-chain risk analysis?

Wallet histories and market activity can involve large amounts of data.

Performing all behavioural analysis directly on-chain would be unnecessarily expensive and restrictive.

CredLayer therefore separates responsibilities:

| Layer | Responsibility |
|---|---|
| Frontend | User interface and wallet interaction |
| Data integration | Retrieve wallet and market activity |
| Risk engine | Analyse patterns and calculate risk |
| Anchor program | Validate authorised submissions and record state |
| Market operator | Review evidence and make policy decisions |

### 5. Why store hashes on-chain?

Detailed reports and transaction histories can be large.

Instead of storing entire reports, CredLayer is designed to store cryptographic evidence hashes and essential assessment metadata.

This reduces on-chain storage requirements while providing a way to verify that an off-chain report corresponds to a previously recorded commitment.

The report format and canonical hash procedure must remain consistent between the reporting service and verifier.

---

## On-Chain Architecture

CredLayer uses one Anchor program named `credlayer`.

The program is designed to manage platform configuration, monitored market policies, wallet risk attestations and market integrity alerts.

### Program accounts

| Account | Purpose |
|---|---|
| PlatformConfig | Stores administrator, reporting authority and platform configuration |
| MarketAccount | Stores monitored market information and risk policy |
| WalletRiskAttestation | Stores the latest authorised wallet risk assessment |
| MarketIntegrityAlert | Stores market-integrity alerts and their review status |

### PDA design

The planned account derivation scheme is:

```text
PlatformConfig
  ["platform_config"]

MarketAccount
  ["market", market_id]

WalletRiskAttestation
  ["wallet_risk", wallet_address]

MarketIntegrityAlert
  ["market_alert", market_id, alert_id]
```

All PDA seeds must be implemented consistently in the Rust program and TypeScript client.

### Planned program instructions

| Instruction | Responsibility |
|---|---|
| initialize_platform | Initialise platform configuration |
| update_authority | Update authorised reporting authority |
| register_market | Register a monitored market |
| update_market_policy | Update market risk settings |
| submit_wallet_attestation | Publish an authorised wallet assessment |
| update_wallet_attestation | Update an existing assessment |
| revoke_wallet_attestation | Revoke an assessment |
| submit_market_alert | Record a market integrity alert |
| update_alert_status | Update alert review status |
| check_market_eligibility | Check a wallet against market risk policy |

### Wallet risk policy

The initial market policy uses a maximum risk score of 30/100.

Higher scores represent higher risk.

| Score | Classification | Threshold result at 30 |
|---:|---|---|
| 0–29 | Low Risk | Pass |
| 30–59 | Medium Risk | Pass only at 30 |
| 60–100 | High Risk | Fail |

The exact eligibility rule is:

```text
eligible = valid_attestation
        AND not_expired
        AND not_revoked
        AND score <= market_threshold
```

The contract must validate the wallet identity, PDA, authority and assessment validity before accepting the result.

Passing this risk check does not guarantee that a wallet is safe or that it satisfies every market requirement.

---

## Risk Intelligence Model

CredLayer is designed to generate explainable assessments rather than unexplained numerical scores.

### Individual wallet risk

The initial design uses up to 50 recent available transactions to examine observable behaviour.

Potential indicators:

- Activity frequency.
- Transaction timing patterns.
- Observable funding relationships.
- Unusual activity concentration.
- Repeated interactions with related accounts.

The risk engine should use documented, deterministic scoring rules for the initial implementation.

### Market-level risk

Market integrity analysis is intended to examine:

- Wallet participation concentration.
- Sudden changes in trading activity.
- Similar behaviour across multiple wallets.
- Observable funding relationships.
- Concentration of positions on specific outcomes.

A market risk assessment should include the evidence behind the score.

### Explainability

Every risk signal should have:

- A signal category.
- A measured observation.
- Supporting evidence.
- A severity.
- A confidence or data-coverage indicator.

CredLayer must distinguish between suspicious patterns and proven manipulation.

---

## Market Integrity Workflow

Consider a hypothetical prediction market.

A group of wallets begins participating in the same outcome within an unusually short period.

Some wallets also show observable funding relationships and unusually concentrated positions.

CredLayer evaluates the activity and produces an alert.

### Example investigation flow

```mermaid
flowchart TD
    A["Unusual Market Activity"] --> B["Collect Relevant Wallet Activity"]
    B --> C["Analyse Funding Relationships"]
    C --> D["Measure Position Concentration"]
    D --> E["Compare Activity Patterns"]
    E --> F{"Suspicious Signals?"}
    F -->|No| G["Continue Monitoring"]
    F -->|Yes| H["Generate Explainable Alert"]
    H --> I["Market Operator Review"]
    I --> J{"Review Outcome"}
    J -->|Needs Investigation| K["Under Review"]
    J -->|Resolved| L["Resolved"]
```

The detection system should not automatically conclude that coordinated activity is malicious.

The market operator remains responsible for interpreting the evidence and deciding on appropriate action.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Frontend application |
| React | UI components |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| shadcn/ui | Interface components |
| Lucide React | Icons |
| Solana Wallet Adapter / Wallet Standard | Wallet discovery and connection |
| Solana RPC | Blockchain data access |
| Rust | Smart contract development |
| Anchor | Solana program framework |
| Anchor TypeScript Client | Program integration |
| Solana Devnet | Development and testing |

The planned risk engine and market-data services will be integrated separately.

---

## Project Structure

The intended repository structure:

```text
credlayer/
│
├── app/
│   ├── page.tsx
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── overview/
│   ├── market-monitor/
│   ├── wallet-intelligence/
│   ├── alerts/
│   ├── activity/
│   └── shared/
│
├── lib/
│   ├── solana/
│   ├── services/
│   ├── hooks/
│   ├── risk/
│   └── utils/
│
├── programs/
│   └── credlayer/
│       └── src/
│           └── lib.rs
│
├── tests/
│
├── Anchor.toml
├── Cargo.toml
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

The actual repository may differ as implementation evolves.

---

## Solana Deployment Information

**Network:** Solana Devnet

**Program name:** `credlayer`

**Program ID:**

```text
HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y
```

**Provided deployment wallet address:**

```text
Ge2UZkH7nEixWuM8YU7WSa4SjHYuKyEjrk5yRYfwVCAb
```

The supplied wallet address is included as deployment information. Its current on-chain role must be verified before treating it as the program admin or authorised reporting authority.

**Solana Explorer:**

[View CredLayer Program on Solana Explorer](https://explorer.solana.com/address/HNRffdAfXkcxybSU5fSKRKL9yYUvEd5QVVk7KJVzNq8Y?cluster=devnet)

[View Provided Wallet on Solana Explorer](https://explorer.solana.com/address/Ge2UZkH7nEixWuM8YU7WSa4SjHYuKyEjrk5yRYfwVCAb?cluster=devnet)

Deployment addresses alone do not establish that all program instructions have been deployed, initialised or tested. Confirm the deployed program, IDL and account configuration before using this README as a deployment verification record.

---

## Security Considerations

CredLayer is designed around the following security principles:

1. Only an authorised reporting authority can submit wallet risk attestations.
2. Only authorised administrators can change platform configuration.
3. Market operators must have permission to manage their market policies and review alerts.
4. Invalid or expired attestations must not pass eligibility checks.
5. Revoked assessments must not be accepted.
6. Private keys must never be exposed in frontend code.
7. Detailed wallet analysis reports should remain off-chain.
8. On-chain records should contain minimal necessary information.
9. Wallet relationships must not be presented as proof of common ownership.
10. Risk scores must not be treated as definitive evidence of fraud.

The reporting authority's private key should be protected in a secure server-side environment. Production deployments should consider stronger key management and administrative controls.

---

## Current Scope and Limitations

CredLayer's architecture is designed for integration in stages.

The following distinctions are important:

| Component | Scope |
|---|---|
| Frontend | Market-integrity application interface |
| Wallet integration | Solana wallet discovery and connection |
| Anchor program | On-chain configuration, attestations, alerts and policy checks |
| Risk engine | Separate integration required |
| Market data ingestion | Separate integration required |
| Automated manipulation detection | Requires the actual detection engine and data sources |
| Market enforcement | Requires integration with the relevant prediction-market program |

A deployed Anchor program does not automatically mean market monitoring or manipulation detection is operational.

The full product requires the frontend, blockchain program, risk engine and market data integrations to work together.

---

## Roadmap

### Phase 1 — Application Foundation

- Build the CredLayer frontend.
- Implement responsive mobile and desktop experiences.
- Integrate multi-wallet connection.
- Prepare application states and integration interfaces.

### Phase 2 — Solana Infrastructure

- Develop the Anchor program.
- Implement platform configuration.
- Implement wallet attestations.
- Implement market registration and policy management.
- Implement market integrity alerts.
- Deploy and test on Devnet.

### Phase 3 — Risk Intelligence

- Build the Solana wallet activity collector.
- Analyse recent wallet transactions.
- Develop explainable wallet risk scoring.
- Implement observable wallet relationship analysis.
- Develop market-level risk indicators.

### Phase 4 — Integration

- Connect the risk engine to the Anchor program.
- Publish authorised wallet attestations.
- Record market integrity alerts.
- Verify on-chain records.
- Connect the frontend to actual market and wallet data.

### Phase 5 — Market Integration

- Integrate with a prediction-market application.
- Demonstrate market eligibility checks.
- Implement supported risk-policy enforcement.
- Test suspicious-activity investigation workflows.

### Phase 6 — Security and Production Readiness

- Conduct smart contract security testing.
- Review authority and key-management controls.
- Test RPC reliability.
- Validate scoring behaviour.
- Test market-policy boundaries.
- Prepare production deployment.

---

## Contributing

Contributions are welcome.

If you are interested in building market integrity infrastructure for Solana, you can contribute to:

- Solana smart contract development.
- Wallet behaviour analysis.
- Market manipulation detection.
- Risk scoring and explainability.
- Frontend and wallet integrations.
- Prediction-market integrations.
- Security research and testing.

When contributing, prioritise reproducible behaviour, clear evidence and secure implementation.

---

## License

Add the project's chosen open-source license here before publishing or accepting external contributions.

---

## Vision

CredLayer aims to become a reusable market-integrity and risk-intelligence layer for Solana prediction markets.

As on-chain markets become more accessible, the infrastructure supporting them must evolve beyond transaction processing and market analytics.

Markets need ways to understand participant behaviour, identify suspicious patterns and make informed decisions.

**CredLayer is building the intelligence layer that helps make prediction markets more transparent, accountable and resilient.**