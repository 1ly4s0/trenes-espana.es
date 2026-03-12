import { handleRenfeRequest } from "./functions/api/renfe.js";

const WORKER_BASE_PATH = "/trenes";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const proxyPath = `${WORKER_BASE_PATH}/api/renfe`;

    if (url.pathname === proxyPath || url.pathname === `${proxyPath}/`) {
      return handleRenfeRequest(request);
    }

    if (url.pathname.startsWith(`${WORKER_BASE_PATH}/`)) {
      return new Response("Not found", { status: 404 });
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
