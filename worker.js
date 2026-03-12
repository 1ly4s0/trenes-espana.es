import { handleRenfeRequest } from "./functions/api/renfe.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/renfe" || url.pathname === "/api/renfe/") {
      return handleRenfeRequest(request);
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
