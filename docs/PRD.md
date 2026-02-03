# Intel Hub — Product Requirements

## Goal

An autonomous intelligence pipeline that continuously monitors news and information sources, surfaces the most significant developments, and delivers synthesized intelligence digests — without requiring manual curation.

## Core Problem

Monitoring multiple information sources (tech news, finance, AI developments, geopolitics) manually is time-intensive and inconsistent. Important signals get lost in noise. Duplicates waste attention.

## Target User

A single technical user who wants to stay current across AI/tech/finance/geopolitics without spending hours reading feeds daily.

## Requirements

### Functional

**Collection**
- Pull from at minimum: Hacker News, Reddit, RSS feeds
- Pull from when configured: SearXNG (web search), Alpaca (financial), NewsAPI
- Pull from when SearXNG available: Twitter/X via site: queries
- All sources collect in parallel
- Failed source never blocks other sources

**Deduplication**
- Remove exact URL duplicates (after UTM parameter stripping)
- Remove near-duplicates using content similarity (SimHash)
- Check both the current batch and historical database

**Classification**
- Classify each article into at least one of 8 topic categories
- Use LLM when available; keyword fallback otherwise
- System must run fully without any LLM configured

**Scoring**
- Score each article 1-10 for significance
- Use LLM when available; heuristic fallback otherwise
- Scores must be usable for filtering and sorting

**Digests**
- Daily digest: top articles from last 24h
- Weekly digest: top articles from last 7 days
- Flash digest: only articles scoring >= 9 from last 4 hours
- All digests in markdown format
- LLM-written when available; structured listing fallback otherwise

**Persistence**
- All articles stored in SQLite
- Full pipeline metrics per sweep (collected, deduped, classified, scored, cost)
- LLM costs tracked per provider per request

**Dashboard**
- Real-time article feed with score and topic display
- Topic filtering
- Source health status
- Digest viewer
- Stats summary (24h articles, dedup ratio, LLM cost, top topics)
- Manual sweep and digest triggers

### Non-Functional

- **Zero external runtime dependencies for the web layer** — vanilla JS dashboard, no CDN required for functionality
- **No build step** — `tsx` runs TypeScript directly
- **Single process, single file database** — simple deployment, no infrastructure
- **Graceful degradation** — every LLM and source failure has a fallback path
- **Cost transparency** — every LLM token tracked and reported

## Out of Scope

- Multi-user support
- Authentication on the dashboard
- Mobile app
- Sending digests via email or Slack
- Full-text article scraping (headlines and snippets only)
- User preferences / personalization
- Public API for external consumers

## Success Criteria

- Service runs continuously for 24+ hours without crashes
- Dedup ratio > 30% after first few sweeps (expected: 40-60%)
- Dashboard reflects new articles within seconds of sweep completion
- System produces usable digests without any LLM key configured
- Total LLM cost for continuous operation is measurable and under $0.10/day with Groq free tier
