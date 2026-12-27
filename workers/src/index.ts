// Cloudflare Worker 入口。
// 根据 URL 分发到 /health | /quote 处理器。

import type { Env } from './cache.js';
import {
  handleFx,
  handleFxHistory,
  handleHealth,
  handleHistory,
  handleQuote,
  handleSearch,
} from './router.js';
import { errorResponse } from './shape.js';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET,OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
        },
      });
    }

    if (request.method !== 'GET') {
      return errorResponse('method_not_allowed', 405);
    }

    const { pathname } = new URL(request.url);

    switch (pathname) {
      case '/health':
        return handleHealth();
      case '/quote':
        return handleQuote(request, env);
      case '/search':
        return handleSearch(request);
      case '/history':
        return handleHistory(request);
      case '/fx':
        return handleFx(request, env);
      case '/fx-history':
        return handleFxHistory(request, env);
      case '/__probe': {
        const urls = [
          'https://www.okx.com/api/v5/market/ticker?instId=BTC-USDT',
          'https://api.bybit.com/v5/market/tickers?category=spot&symbol=BTCUSDT',
          'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true',
          'https://api.coinbase.com/v2/prices/BTC-USD/spot',
          'https://api.kraken.com/0/public/Ticker?pair=XBTUSD',
        ];
        const out: Record<string, string> = {};
        for (const u of urls) {
          try {
            const r = await fetch(u);
            out[new URL(u).host] = String(r.status);
          } catch (e) {
            out[new URL(u).host] = 'ERR ' + (e instanceof Error ? e.message : String(e));
          }
        }
        return Response.json(out);
      }
      default:
        return errorResponse('not_found', 404);
    }
  },
} satisfies ExportedHandler<Env>;
