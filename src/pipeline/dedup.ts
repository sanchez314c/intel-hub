// pipeline/dedup.ts — Deduplication via SimHash + URL normalization

import type { RawArticle } from "../shared/types.js";
import type { DedupResult } from "./types.js";
import { simHash, hammingDistance, normalizeUrl } from "../shared/utils.js";
import { articlesRepo } from "../db/repositories.js";

const SIMHASH_THRESHOLD = 8; // Hamming distance threshold for near-duplicates

/**
 * Deduplicate articles using two strategies:
 * 1. URL normalization — exact URL match after stripping UTM params
 * 2. SimHash — content similarity on title + snippet
 */
export function dedup(articles: RawArticle[]): DedupResult {
  const seen = new Map<string, string>(); // dedupKey → fingerprint
  const unique: RawArticle[] = [];
  let duplicateCount = 0;

  for (const article of articles) {
    // 1. URL dedup
    const normalizedUrl = normalizeUrl(article.url);
    if (seen.has(normalizedUrl)) {
      duplicateCount++;
      continue;
    }

    // Check if URL already in database
    if (articlesRepo.exists(normalizedUrl)) {
      duplicateCount++;
      continue;
    }

    // 2. SimHash content dedup
    const text = `${article.title} ${article.snippet}`;
    const fingerprint = simHash(text);

    let isDuplicate = false;
    for (const [, existingFP] of seen) {
      if (hammingDistance(fingerprint, existingFP) < SIMHASH_THRESHOLD) {
        isDuplicate = true;
        break;
      }
    }

    if (isDuplicate) {
      duplicateCount++;
      continue;
    }

    // Check fingerprint similarity in DB (check a few recent)
    if (articlesRepo.existsFingerprint(fingerprint)) {
      duplicateCount++;
      continue;
    }

    seen.set(normalizedUrl, fingerprint);
    // Store fingerprint and dedupKey on the article for downstream use
    (article as RawArticle & { _fingerprint: string; _dedupKey: string })._fingerprint = fingerprint;
    (article as RawArticle & { _dedupKey: string })._dedupKey = normalizedUrl;
    unique.push(article);
  }

  console.log(`[dedup] ${articles.length} → ${unique.length} unique (${duplicateCount} duplicates removed)`);
  return { unique, duplicateCount };
}
