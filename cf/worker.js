// Serves the static site like Vercel did: exact paths (/projects.html stays /projects.html),
// directory indexes (/ and /stuff/), every other hostname redirected to r1s.ing, and http to https.
const HOST = "r1s.ing";
// Old and alternate hostnames: 301 to the same path on r1s.ing.
const REDIRECT_HOSTS = new Set(["www.r1s.ing", "aarohanniraula.com.np", "www.aarohanniraula.com.np"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Old domain and www -> r1s.ing (permanent, so search engines move over), and http -> https.
    const local = url.hostname.endsWith(".workers.dev") || url.hostname === "localhost";
    if (REDIRECT_HOSTS.has(url.hostname)) {
      url.hostname = HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    if (url.protocol === "http:" && !local) {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }
    // /stuff -> /stuff/ (so relative links inside the page resolve), then directory -> index.html
    if (!url.pathname.endsWith("/") && !url.pathname.split("/").pop().includes(".")) {
      const dir = await env.ASSETS.fetch(new URL(`${url.pathname}/index.html`, url), request);
      if (dir.ok) {
        url.pathname += "/";
        return Response.redirect(url.toString(), 308);
      }
    }
    if (url.pathname.endsWith("/")) {
      return env.ASSETS.fetch(new Request(new URL(`${url.pathname}index.html${url.search}`, url), request));
    }
    const res = await env.ASSETS.fetch(request);
    // unpublished or removed posts go to the blog list instead of a dead page
    if (res.status === 404 && /^\/blog\/[^/]+\.html$/.test(url.pathname)) {
      return Response.redirect(new URL("/blog.html", url).toString(), 302);
    }
    return res;
  },
};
