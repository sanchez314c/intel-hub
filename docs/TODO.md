# TODO

## Known Issues

- SimHash deduplication can miss articles with significantly reworded titles covering the same event
- Twitter/X source adapter depends on SearXNG proxy, which can be rate-limited or return stale results
- LLM classification fallback chain can be slow when the primary provider (GLM) is unavailable
- WebSocket reconnection on the dashboard doesn't replay missed events from the gap period
- Cost tracking rounds token counts, which accumulates small discrepancies over long runs

## Planned Features

### High Priority
- [ ] Email digest delivery (daily/weekly summaries sent to configured addresses)
- [ ] Custom topic categories (user-defined beyond the 8 hardcoded ones)
- [ ] Article bookmarking and export from dashboard
- [ ] Source adapter health monitoring panel in the UI

### Medium Priority
- [ ] Historical trend analysis across topic categories over time
- [ ] Configurable scoring weights per topic category
- [ ] Dashboard filtering by date range and source
- [ ] Batch re-classification of existing articles when prompts change

### Low Priority
- [ ] Mobile-responsive dashboard layout
- [ ] RSS output feed for downstream consumption
- [ ] Webhook notifications for high-score articles
- [ ] Multi-user support with separate dashboards

## Technical Debt

- Source adapter retry logic is inconsistent across adapters (some use exponential backoff, some don't)
- SQLite may become a bottleneck at very high article volumes; evaluate PostgreSQL migration path
- LLM prompt templates are hardcoded in source files rather than externalized
- Test coverage is minimal; adapter mocking infrastructure doesn't exist yet
- TypeScript strict mode is enabled but some `any` types remain in adapter response parsing
