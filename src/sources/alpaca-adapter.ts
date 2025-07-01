// sources/alpaca-adapter.ts — Alpaca Markets news API

import type { SourceAdapter, AlpacaNewsItem } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { config } from "../config.js";

const ALPACA_NEWS_URL = "https://data.alpaca.markets/v1beta1/news";

export class AlpacaAdapter implements SourceAdapter {
  id = "alpaca";
  name = "Alpaca News";
  enabled = !!(config.alpacaKeyId && config.alpacaSecret);

  async collect(): Promise<RawArticle[]> {
    if (!this.enabled) return [];

    try {
      const params = new URLSearchParams({
        limit: "50",
        sort: "desc",
      });

      const res = await fetch(`${ALPACA_NEWS_URL}?${params}`, {
        headers: {
          "APCA-API-KEY-ID": config.alpacaKeyId,
          "APCA-API-SECRET-KEY": config.alpacaSecret,
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return [];

      const data = await res.json() as { news: AlpacaNewsItem[] };
      if (!data.news?.length) return [];

      return data.news.map(item => ({
        title: item.headline,
        url: item.url,
        snippet: (item.summary || "").slice(0, 500),
        source: item.source || "Alpaca",
        sourceAdapter: this.id,
        publishedAt: item.created_at,
        author: item.author || undefined,
        symbols: item.symbols?.length ? item.symbols : undefined,
      }));
    } catch {
      return [];
    }
  }
}
