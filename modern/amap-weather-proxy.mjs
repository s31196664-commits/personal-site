export const amapWeatherPath = "/_AMapService/v3/weather/weatherInfo";

export function weatherHandler(key, secret) {
  return async (request, response) => {
    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET" }).end();
      return;
    }
    if (!key || !secret) {
      response.writeHead(503).end();
      return;
    }

    const query = new URL(request.url ?? "", "http://localhost").searchParams;
    const upstream = new URL("https://restapi.amap.com/v3/weather/weatherInfo");
    upstream.search = query.toString();
    upstream.searchParams.set("key", key);
    upstream.searchParams.set("jscode", secret);

    try {
      const reply = await fetch(upstream, {
        headers: request.headers.referer ? { referer: request.headers.referer } : {},
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const weather = await reply.text();
      response.writeHead(reply.status, {
        "Content-Type": reply.headers.get("content-type") ?? "application/json",
      });
      response.end(weather);
    } catch {
      response.writeHead(502).end();
    }
  };
}

export function amapWeatherProxy(key, secret) {
  function attach(server) {
    if (key && secret) server.middlewares.use(amapWeatherPath, weatherHandler(key, secret));
  }
  return { name: "amap-weather-proxy", configureServer: attach, configurePreviewServer: attach };
}
