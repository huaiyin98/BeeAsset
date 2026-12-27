// Binance Public API —— 覆盖加密货币（对 USDT 报价）。
// 源站：https://data-api.binance.vision/api/v3/ticker/24hr?symbol=BTCUSDT
// （用 binance.vision 公开行情域名：api.binance.com 对 Cloudflare Workers 出口 IP 返回 451）
//
// 对应 BeeAssets `symbol = 'BTC'` 会自动拼成 `BTCUSDT`。

import type { AssetCategory, Quote } from '../shape.js';

const ENDPOINT = 'https://data-api.binance.vision/api/v3/ticker/24hr';

interface BinanceTicker24hr {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  // ...其他字段省略
}

export async function fetchBinanceQuote(
  symbol: string,
  category: AssetCategory,
): Promise<Quote> {
  try {
    return await fetchBinanceQuoteInner(symbol, category);
  } catch (e) {
    // Binance 对 Cloudflare Workers 出口 IP 返回 451/403 → 退到 Coinbase 现货价
    console.error('binance quote failed, trying coinbase', e);
    return await fetchCoinbaseQuote(symbol, category);
  }
}

async function fetchBinanceQuoteInner(
  symbol: string,
  category: AssetCategory,
): Promise<Quote> {
  // BeeAssets 传 symbol='BTC'，转成 Binance 的 'BTCUSDT' 对
  const pair = symbol.toUpperCase().endsWith('USDT')
    ? symbol.toUpperCase()
    : `${symbol.toUpperCase()}USDT`;

  const res = await fetch(`${ENDPOINT}?symbol=${encodeURIComponent(pair)}`);

  if (res.status === 400) {
    throw new Error('binance_symbol_not_found');
  }
  if (res.status === 429) {
    throw new Error('binance_rate_limit');
  }
  if (!res.ok) {
    throw new Error(`binance_http_${res.status}`);
  }

  const body = (await res.json()) as BinanceTicker24hr;
  if (!body.lastPrice) {
    throw new Error('binance_no_price');
  }

  return {
    symbol, // 返回用户传的原 symbol（不含 USDT 后缀）
    category,
    price: body.lastPrice,
    currency: 'USDT',
    dayChangePercent: body.priceChangePercent,
    fetchedAt: new Date().toISOString(),
    source: 'binance',
  };
}

async function fetchCoinbaseQuote(
  symbol: string,
  category: AssetCategory,
): Promise<Quote> {
  const url = `https://api.coinbase.com/v2/prices/${encodeURIComponent(
    symbol.toUpperCase(),
  )}-USD/spot`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`coinbase_http_${res.status}`);
  }

  const body = (await res.json()) as { data?: { amount?: string } };
  const amount = body.data?.amount;
  if (!amount) {
    throw new Error('coinbase_no_price');
  }

  return {
    symbol,
    category,
    price: amount,
    currency: 'USD',
    fetchedAt: new Date().toISOString(),
    source: 'coinbase',
  };
}
