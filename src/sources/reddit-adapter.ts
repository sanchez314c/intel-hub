// sources/reddit-adapter.ts — Reddit public JSON API (no auth required)

import type { SourceAdapter, RedditListing } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { sleep } from "../shared/utils.js";

const SUBREDDITS = [
  "technology",
  "artificial",
  "wallstreetbets",
  "cryptocurrency",
  "science",
  "worldnews",
  "futurology",
];

const USER_AGENT = "IntelHub/1.0 (Linux; Node.js)";

export class RedditAdapter implements SourceAdapter {
  id = "reddit";
  name = "Reddit";
  enabled = true;

  async collect(): Promise<RawArticle[]> {
    const articles: RawArticle[] = [];

    // Sequential with delay to respect Reddit rate limits
    for (const sub of SUBREDDITS) {
      try {
        const posts = await this.fetchSubreddit(sub);
        articles.push(...posts);
        await sleep(500); // Reddit rate limit: ~60 req/min
      } catch (err) {
        console.warn(`[reddit] r/${sub} failed:`, err instanceof Error ? err.message : String(err));
      }
    }

    return articles;
  }

  private async fetchSubreddit(subreddit: string): Promise<RawArticle[]> {
    const res = await fetch(`https://www.reddit.com/r/${subreddit}/hot.json?limit=15&raw_json=1`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return [];

    const data: RedditListing = await res.json();
    return data.data.children
      .filter(p => !p.data.is_self || p.data.selftext.length > 50)
      .map(p => ({
        title: p.data.title,
        url: p.data.is_self
          ? `https://reddit.com${p.data.permalink}`
          : p.data.url,
        snippet: p.data.selftext?.slice(0, 400) || "",
        source: `r/${p.data.subreddit}`,
        sourceAdapter: this.id,
        publishedAt: new Date(p.data.created_utc * 1000).toISOString(),
        author: p.data.author,
        metadata: { score: p.data.score, comments: p.data.num_comments, subreddit: p.data.subreddit },
      }));
  }
}
