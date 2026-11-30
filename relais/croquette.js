// Relais de Croquette (un seul Cloudflare Worker, deux adresses) :
//   …/voix     → transforme un texte en voix ElevenLabs (son mp3)
//   …/cerveau  → envoie une question à l'IA Claude et renvoie la réponse en texte
//
// Aucune clé n'est dans ce fichier : elles sont gardées comme « secrets » dans
// Cloudflare. Ce fichier peut donc rester public.
//
// Variables à créer dans Cloudflare (Settings → Variables and Secrets) :
//   ELEVENLABS_API_KEY  (secret)  clé du compte ElevenLabs
//   VOICE_ID            (texte)   identifiant de la voix choisie
//   ANTHROPIC_API_KEY   (secret)  clé de l'API Claude (console.anthropic.com)
//   MODEL               (texte)   nom du modèle Claude à utiliser
//   ALLOWED_ORIGIN      (texte)   https://automation480.github.io

const SYSTEME = `Tu es Croquette, l'assistante personnelle de Louis. Tu parles français du Québec, avec un ton chaleureux et simple.
Tes réponses sont lues à voix haute sur un téléphone : réponds en 1 à 3 phrases courtes, sans listes, sans titres, sans astérisques, sans liens ni émojis.
Écris les nombres et les unités comme on les dit (par exemple « 2 litres », « 150 chevaux »).
Si tu n'es pas sûre d'un fait récent (nouvelles, prix, horaires, résultats), utilise la recherche web.
Si on te demande d'agir sur l'agenda, les tâches ou la ville, dis à Louis la phrase exacte à te dire, par exemple « mets-moi un rendez-vous chez le dentiste le 5 décembre à 14 h ».
Tu ne peux ni envoyer ni supprimer de courriels.`;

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

    let body = {};
    try { body = await req.json(); } catch (e) {}
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    if (path.endsWith("/cerveau")) return cerveau(body, env, cors);
    return voix(body, env, cors);
  },
};

async function voix(body, env, cors) {
  const text = String(body.text || "").slice(0, 600);
  if (!text.trim()) return new Response("Texte manquant", { status: 400, headers: cors });
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${env.VOICE_ID}?output_format=mp3_44100_64`,
    {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
    }
  );
  if (!r.ok) {
    // renvoie un court résumé de l'erreur ElevenLabs (jamais la clé) pour aider à comprendre
    const detail = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    return new Response("ElevenLabs " + r.status + " " + detail, { status: 502, headers: cors });
  }
  return new Response(r.body, { headers: { ...cors, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
}

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

async function cerveau(body, env, cors) {
  // Garde seulement les 12 derniers messages, en texte, de longueur raisonnable.
  let messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  // La conversation doit commencer par Louis et finir par sa question.
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ erreur: "Question manquante" }, 400, cors);
  // Fusionne deux messages de suite du même côté.
  messages = messages.reduce((acc, m) => {
    const last = acc[acc.length - 1];
    if (last && last.role === m.role) last.content += "\n" + m.content; else acc.push({ ...m });
    return acc;
  }, []);

  const contexte = String(body.contexte || "").slice(0, 400);
  const system = contexte ? `${SYSTEME}\n\nContexte en ce moment : ${contexte}` : SYSTEME;

  const requete = {
    model: env.MODEL,
    max_tokens: 4000,
    system,
    output_config: { effort: "low" },
    fallbacks: "default",
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "CA", region: "Quebec", timezone: "America/Toronto" } }],
    messages,
  };

  let data = null;
  // Une recherche web longue peut demander de « continuer » (pause_turn) : on relance au plus 3 fois.
  for (let tour = 0; tour < 3; tour++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2026-10-21",
        "anthropic-beta": "server-side-fallback-2026-07-01",
        "content-type": "application/json",
      },
      body: JSON.stringify(requete),
    });
    if (!r.ok) {
      const statut = r.status === 429 || r.status >= 500 ? 503 : 502;
      return json({ erreur: "IA indisponible (" + r.status + ")" }, statut, cors);
    }
    data = await r.json();
    if (data.stop_reason !== "pause_turn") break;
    requete.messages = [...messages, { role: "assistant", content: data.content }];
  }

  if (data.stop_reason === "refusal") return json({ texte: "Désolée, je ne peux pas répondre à ça." }, 200, cors);
  const texte = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .replace(/[*#_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return json({ texte: texte || "Je n'ai pas trouvé de réponse, peux-tu reformuler ?" }, 200, cors);
}
