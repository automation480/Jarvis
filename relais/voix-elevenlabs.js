// Relais de voix pour Croquette (Cloudflare Worker).
// La clé ElevenLabs n'est JAMAIS dans ce fichier : elle est gardée comme « secret »
// dans Cloudflare (ELEVENLABS_API_KEY). Ce fichier peut donc être public.
//
// Variables à créer dans Cloudflare :
//   ELEVENLABS_API_KEY  (secret)  la clé de ton compte ElevenLabs
//   VOICE_ID            (texte)   l'identifiant de la voix choisie
//   ALLOWED_ORIGIN      (texte)   https://automation480.github.io

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || "https://automation480.github.io";
    const cors = {
      "Access-Control-Allow-Origin": allowed,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST" || origin !== allowed) return new Response("Interdit", { status: 403, headers: cors });

    let text = "";
    try { text = String((await req.json()).text || "").slice(0, 600); } catch (e) {}
    if (!text.trim()) return new Response("Texte manquant", { status: 400, headers: cors });

    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${env.VOICE_ID}?output_format=mp3_44100_64`,
      {
        method: "POST",
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
      }
    );
    if (!r.ok) return new Response("Erreur voix " + r.status, { status: 502, headers: cors });
    return new Response(r.body, { headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  },
};
