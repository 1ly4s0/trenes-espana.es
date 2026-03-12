const ALLOWED_HOSTS = new Set([
  "tiempo-real.largorecorrido.renfe.com"
]);

const ALLOWED_PATHS = new Set([
  "/renfe-visor/flotaLD.json",
  "/renfe-visor/trenesConEstacionesLD.json"
]);

function corsHeaders(origin = "*") {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function badRequest(message, origin) {
  return new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(origin)
    }
  });
}

export async function onRequest(context) {
  const { request } = context;
  return handleRenfeRequest(request);
}

export async function handleRenfeRequest(request) {
  const origin = request.headers.get("Origin") || "*";

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(origin)
    });
  }

  if (request.method !== "GET") {
    return new Response("Method not allowed", {
      status: 405,
      headers: corsHeaders(origin)
    });
  }

  const reqUrl = new URL(request.url);
  const targetParam = reqUrl.searchParams.get("url");
  if (!targetParam) {
    return badRequest("Missing url query param", origin);
  }

  let targetUrl;
  try {
    targetUrl = new URL(targetParam);
  } catch {
    return badRequest("Invalid url query param", origin);
  }

  if (targetUrl.protocol !== "https:") {
    return badRequest("Only HTTPS targets are allowed", origin);
  }

  if (!ALLOWED_HOSTS.has(targetUrl.hostname)) {
    return badRequest("Target host not allowed", origin);
  }

  if (!ALLOWED_PATHS.has(targetUrl.pathname)) {
    return badRequest("Target path not allowed", origin);
  }

  const upstream = await fetch(targetUrl.toString(), {
    method: "GET",
    headers: {
      "User-Agent": "Trenes-Espana-Proxy/1.0"
    },
    cf: {
      cacheTtl: 0,
      cacheEverything: false
    }
  });

  const responseHeaders = new Headers({
    ...corsHeaders(origin),
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0"
  });

  const upstreamContentType = upstream.headers.get("Content-Type");
  if (upstreamContentType) {
    responseHeaders.set("Content-Type", upstreamContentType);
  } else {
    responseHeaders.set("Content-Type", "application/json; charset=utf-8");
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders
  });
}
