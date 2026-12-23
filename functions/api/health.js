export async function onRequest(context) {
  const kv = context.env?.FOLIOWORTH;
  const out = {
    ok: true,
    kvBound: Boolean(kv),
    storage: kv ? "kv" : "memory",
    roundtrip: null,
    error: null,
  };

  if (kv) {
    try {
      const key = `health:probe`;
      const stamp = String(Date.now());
      await kv.put(key, stamp, { expirationTtl: 60 });
      const readBack = await kv.get(key);
      out.roundtrip = readBack === stamp ? "ok" : `mismatch:${readBack}`;
    } catch (error) {
      out.roundtrip = "error";
      out.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }

  return new Response(JSON.stringify(out), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
