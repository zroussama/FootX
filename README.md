<div align="center">

<img width="1344" height="756" alt="Gemini_Generated_Image_h88i2xh88i2xh88i" src="https://github.com/user-attachments/assets/913cf81b-d66f-475a-af8b-616d6e081d17" />

# ⚽ FootX
**Live Football Intelligence Workspace** — *High-Precision White-Theme Match, Standings & Tactical Telemetry*

[![React](https://img.shields.io/badge/React-19-0F172A?style=for-the-badge&logo=react&logoColor=38BDF8)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x_Strict-0F172A?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=06B6D4)](https://tailwindcss.com/)
[![Typography](https://img.shields.io/badge/Fonts-Poppins_%2B_JetBrains_Mono-0F172A?style=for-the-badge)](https://fonts.google.com/)
[![Security](https://img.shields.io/badge/Secrets-Server--Only_Proxy-0F172A?style=for-the-badge&logo=shield&logoColor=10B981)](#security--reliability-engineering)
[![Quota Guard](https://img.shields.io/badge/Quota_Engine-TTL_%2B_Coalescing-0F172A?style=for-the-badge&logo=speedtest&logoColor=F59E0B)](#quota-management--caching-strategy)

*Real-time fixtures, standings, scorers, squads, player metrics, head-to-head histories, tactical formations, match stats/events, predictions, and bookmarks across 12 competitions.*

[Architecture](#-system-architecture) • [Use Cases](#-use-case-workflows) • [Upstream Matrix](#-upstream-data-source-matrix) • [Security & Quotas](#-security--reliability-engineering) • [Project Structure](#-project-structure)

</div>

---

## Overview

**FootX** is a high-precision, white-theme (`#F8FAFC` surfaces with `#0F172A` primary ink, `Poppins` UI typography, and `JetBrains Mono` `tabular-nums` alignment) live football intelligence workspace. It unifies structured tournament and club data from `football-data.org` v4 with lazy-loaded, on-demand match intelligence from `API-Football` v3 behind a server-side proxy that protects API keys, enforces strict input validation, and conserves tight daily request quotas.

---

## Core Engineering & Product Highlights

* **12-Competition Coverage (`football-data.org` v4):** Unified views across `WC`, `CL`, `BL1`, `DED`, `BSA`, `PD`, `FL1`, `ELC`, `PPL`, `EC`, `SA`, and `PL` covering live, scheduled, and finished fixtures, standings tables, top scorers, club squads, player metrics, and head-to-head records.
* **On-Demand Match Intelligence (`API-Football` v3):** Lazy-loads **Stats & Events**, **Lineups & Formations**, and **Predictions** inside the match detail modal only when inspected, paired with daily quota visibility.
* **Quota-Resilient Backend Proxy:** Combines server-side TTL caching, in-flight request coalescing, and quota tracking to shield upstream rate limits and preserve the 100 requests/day `API-Football` free tier against traffic bursts or redundant polling.
* **Precision White-Theme UI & Alignment:** Built around centered matchup and head-to-head score rows, responsive mobile heading scaling, tabular numerals (`tabular-nums` via `JetBrains Mono`), and `#F8FAFC` / `#0F172A` visual contrast styled with `Poppins`.

---

## System Architecture

### Data Flow & Proxy Topology

```mermaid
flowchart LR
    subgraph Client["Browser Client (React / TypeScript / Tailwind v4)"]
        UI["Core Views<br/>(Matches, Standings, Scorers,<br/>Teams, H2H, Bookmarks)"]
        Modal["Match Detail Modal<br/>(Lazy Tabs: Stats & Events,<br/>Lineups, Predictions)"]
        Sanitizer["Asset & Link Sanitizer<br/>(Crests, External Links,<br/>tabular-nums Telemetry)"]
    end

    subgraph Proxy["Backend Proxy Layer (Server Environment Only)"]
        Validator["Allowlist & Type Guard Validator<br/>(Competition Codes, IDs,<br/>ISO Dates, Status Enums)"]
        Cache["TTL Cache + In-Flight<br/>Request Coalescing"]
        Quota["Daily Quota Tracker &<br/>Rate-Limit Inspector"]
    end

    subgraph Upstreams["Upstream Football APIs"]
        FD["api.football-data.org/v4<br/>(Server Auth Token)"]
        AF["v3.football.api-sports.io<br/>(x-apisports-key Header)"]
    end

    UI -->|"Validated Query Params"| Validator
    Modal -.->|"On-Demand Tab Fetch"| Validator
    Validator --> Cache
    Cache -->|"Cache Miss / Coalesced"| Quota
    Quota -->|"Fixtures, Tables, Scorers,<br/>Squads, H2H"| FD
    Quota -->|"Stats, Events, Lineups,<br/>Predictions"| AF
    FD --> Sanitizer
    AF --> Sanitizer
    Sanitizer --> UI
    Sanitizer --> Modal

```

---

## Use Case Workflows

```mermaid
flowchart TD
    User(["Football Analyst / User"])

    subgraph Browse["1. Competition & Entity Exploration"]
        UC1["Filter Fixtures by Competition<br/>(12 Codes) & Status"]
        UC2["Inspect Standings, Top Scorers,<br/>Squads, Player Metrics & H2H"]
        UC3["Bookmark Matches & Clubs<br/>for Quick Return"]
    end

    subgraph DeepDive["2. Lazy Match Intelligence"]
        UC4["Open Match Detail Modal"]
        UC5["Switch to Stats & Events,<br/>Lineups, or Predictions Tab"]
        UC6["Inspect Daily Quota Status<br/>Before/After Upstream Call"]
    end

    subgraph Guardrails["3. Proxy & Safety Enforcement"]
        UC7["Reject Invalid Codes, IDs,<br/>Dates, or Unsafe URLs"]
        UC8["Serve Cached / Coalesced<br/>Response Within TTL"]
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    UC4 --> UC5
    UC5 --> UC6
    UC1 -.-> UC7
    UC2 -.-> UC7
    UC5 -.-> UC8
    UC6 -.-> UC8

```

---

## Upstream Data Source Matrix

| Dimension | `football-data.org` v4 | `API-Football` v3 (`api-sports.io`) |
| --- | --- | --- |
| **Primary Role** | Core competition schedules, standings, scorers, squads, player metrics, and H2H | Deep fixture-level match stats/events, lineups/formations, and predictions |
| **Scope & Coverage** | 12 configured competitions (`WC`, `CL`, `BL1`, `DED`, `BSA`, `PD`, `FL1`, `ELC`, `PPL`, `EC`, `SA`, `PL`) | On-demand per-fixture enrichment inside the match modal |
| **Fetch Strategy** | Primary workspace views & entity lookups | Strictly lazy-loaded per active modal tab |
| **Server Env Var** | `FOOTBALL_DATA_API_KEY` (Required) | `APISPORTS_KEY` (Optional; enables enriched modal tabs) |
| **Auth Header** | Server-side token header on backend proxy | `x-apisports-key` header on backend proxy only |
| **Quota Sensitivity** | Protected via server TTL cache & request coalescing | High priority conservation (e.g., 100 req/day free tier) via lazy hydration, caching, and coalescing |

---

## Security & Reliability Engineering

* **Zero Client-Side Secret Exposure:** `FOOTBALL_DATA_API_KEY` and `APISPORTS_KEY` live exclusively in server environment variables or AI Studio Secrets and are never exposed to client bundles or browser network payloads.
* **Strict Allowlist & Input Validation:** Every proxy endpoint validates competition codes, numeric identifiers, `YYYY-MM-DD` dates, and status enums against explicit allowlists and type guards prior to making external calls.
* **Upstream Error & Rate-Limit Guardrails:** Enforces clean upstream headers (`x-apisports-key` for `API-Football`), reads rate-limit headers, and handles both transport/HTTP failures and structured API error payloads gracefully.
* **Asset & Link Sanitization:** Validates and sanitizes external club links and crest URLs before rendering to block unsafe URI schemes and avoid broken media states.

---

## Quota Management & Caching Strategy

* **Lazy Tab Hydration:** Match statistics, lineups/formations, and predictions are never fetched in bulk for match lists—they trigger only when a user opens a fixture modal and selects that specific tab.
* **Server-Side TTL Caching:** Frequently requested fixtures, standings, and reference payloads are cached in memory/server store with bounded TTLs to absorb repeat views and navigation.
* **In-Flight Request Coalescing:** Concurrent requests sharing identical normalized parameters join the same pending upstream promise instead of firing duplicate external requests.
* **Transparent Quota Visibility:** Surfaces daily quota telemetry so users and operators can see remaining capacity and predictable request consumption.

---

## Environment Variables

Configure these variables on the server (for example in `.env` or AI Studio Secrets):

| Variable | Description | Required |
| --- | --- | --- |
| `FOOTBALL_DATA_API_KEY` | Server API key for `api.football-data.org/v4` (fixtures, standings, scorers, teams, player metrics, H2H) | **Yes** |
| `APISPORTS_KEY` | Server key sent via `x-apisports-key` to `v3.football.api-sports.io` (match stats/events, lineups, predictions) | **Optional** |

---

## Getting Started

1. **Configure Environment Secrets:** Set `FOOTBALL_DATA_API_KEY` (and optionally `APISPORTS_KEY`) in your server environment or AI Studio Secrets—never in client-exposed variables.
2. **Install Dependencies & Verify:** Install packages, run typecheck/lint/build checks, and start the development or production server.
3. **Explore Match & Competition Views:** Switch across the 12 competitions, inspect standings, scorers, squads, and H2H rows, bookmark key matches/clubs, and open a match modal to lazy-load stats/events, lineups, or predictions while monitoring quota status.

---

## Project Structure

```text
footx/
├── public/
│   └── favicon.svg                  # Brand mark & static assets
├── src/
│   ├── components/
│   │   ├── layout/                  # Top bar, competition switcher, responsive shell
│   │   ├── matches/                 # Fixture list, centered score rows, match modal
│   │   ├── standings/               # League tables & golden-boot scorers
│   │   ├── clubs/                   # Squads, player metrics, H2H & bookmarks
│   │   └── ui/                      # Shared primitives & tabular numeric badges
│   ├── hooks/                       # Lazy tab loaders, bookmarks & view state hooks
│   ├── lib/
│   │   ├── validation.ts            # Allowlists, date/ID guards & URL sanitizers
│   │   └── formatters.ts            # Tabular numbers, dates & display helpers
│   ├── server/
│   │   ├── cache.ts                 # TTL cache & in-flight promise coalescing
│   │   ├── quota.ts                 # Daily quota counter & rate-limit helpers
│   │   └── upstreams/               # football-data.org v4 & API-Football v3 clients
│   ├── styles/                      # Tailwind v4 tokens (#F8FAFC / #0F172A, fonts)
│   ├── types/                       # Strict domain & upstream DTO definitions
│   └── App.tsx                      # Root application workspace
├── .env.example                     # Sample server environment variable keys
├── package.json
├── tsconfig.json
└── README.md

```

<img width="1344" height="756" alt="Gemini_Generated_Image_xzi867xzi867xzi8" src="https://github.com/user-attachments/assets/4490fe4d-ab5a-4d5e-bd8f-0cdd235eb98d" />
