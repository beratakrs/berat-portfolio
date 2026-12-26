/* Web bridge: shims window.pywebview.api over POST /api/cs-lab */
(function () {
  if (window.pywebview && window.pywebview.api) return;

  async function callApi(method, args) {
    const res = await fetch("/api/cs-lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: method, args: args }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error("cs-lab API error (" + res.status + "): " + text);
    }
    return res.json();
  }

  const apiProxy = new Proxy(
    {},
    {
      get: function (_target, prop) {
        if (typeof prop !== "string") return undefined;
        return function () {
          const args = Array.prototype.slice.call(arguments);
          return callApi(prop, args);
        };
      },
    }
  );

  window.pywebview = { api: apiProxy };
})();
