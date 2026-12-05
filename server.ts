import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY sozlanmagan. AI Studio Settings > Secrets bo'limida kalitni tekshiring."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
function getGeminiTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY sozlanmagan. AI Studio Settings > Secrets bo'limida kalitni tekshiring."
    );
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedTtsClient;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("econnreset") ||
    msg.includes("etimedout")
  );
}

function formatFriendlyAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return "Hozir Gemini AI serverlarida yuklama vaqtincha yuqori. Iltimos, 5–10 soniyadan keyin qayta yuboring.";
  }
  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return "API so'rov limiti vaqtincha to'ldi. Birozdan so'ng qayta urinib ko'ring.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return "GEMINI_API_KEY noto'g'ri yoki ruxsati cheklangan. Kalitni tekshiring.";
  }
  return raw;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  primaryModel: string,
  fallbackModel: string,
  contents: unknown,
  config?: Record<string, unknown>
) {
  const attempts: { model: string; delayMs: number }[] = [
    { model: primaryModel, delayMs: 0 },
    { model: primaryModel, delayMs: 800 },
    { model: fallbackModel, delayMs: 400 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) await sleep(step.delayMs);
    const stepConfig =
      step.model === "gemini-3.1-flash-lite" && config
        ? { ...config, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
        : config;

    try {
      return await ai.models.generateContent({
        model: step.model,
        contents: contents as never,
        config: stepConfig as never,
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
      console.warn(`[Gemini retry] ${step.model} transient error, trying next fallback...`);
    }
  }
  throw lastErr;
}


async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "15mb" }));

  // Health & AI capability check (never exposes secrets)
  app.get("/api/health", (_req, res) => {
    const key = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      aiConfigured: Boolean(key && key !== "MY_GEMINI_API_KEY"),
    });
  });

  // AI Agronomik Yordamchi (multi-turn chat + farm context)
  app.post("/api/ai/assistant", async (req, res) => {
    try {
      const { question, history, context } = req.body ?? {};
      const cleanQuestion = String(question ?? "").trim();
      if (!cleanQuestion) {
        return res.status(400).json({ error: "Savol matni bo'sh bo'lishi mumkin emas." });
      }

      const ai = getGeminiClient();

      const contextSummary = JSON.stringify(context ?? {}, null, 2);
      const historyLines = Array.isArray(history)
        ? history
            .slice(-8)
            .map((m: { role?: string; text?: string }) => {
              const speaker = m.role === "user" ? "Fermer" : "Agronom AI";
              return `${speaker}: ${String(m.text ?? "").trim()}`;
            })
            .join("\n")
        : "";

      const prompt = [
        "FERMER XO'JALIGI KONTEKSTI (JSON):",
        contextSummary,
        historyLines ? `\nOLDINGI SUHBAT:\n${historyLines}` : "",
        `\nJORIY SAVOL:\n${cleanQuestion}`,
      ]
        .filter(Boolean)
        .join("\n");

      const response = await generateWithFallback(
        ai,
        "gemini-4-hydrogen",
        "gemini-3.1-flash-lite",
        prompt,
        {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "Siz O'zbekiston sharoitida ishlaydigan tajribali raqamli agronom va suv xo'jaligi mutaxassisisiz (TOMCHIAQL platformasi). " +
            "Barcha javoblarni tushunarli, amaliy va aniq o'zbek tilida (lotin alifbosida) bering. " +
            "Agar fermerning xo'jalik, dala, tuproq namligi, harorati, sho'rlanish yoki ob-havo ma'lumotlari kontekstda berilgan bo'lsa, ulardan aniq foydalaning va raqamlarga tayaning. " +
            "Suv hisobida 1 mm = 10 m³/ga qoidasi, ETc = ET₀ × Kc formulasi, sho'r yuvish (EC bo'yicha), defitsit sug'orish ustuvorligi va ayoz/garmseldan himoya choralarini yodda tuting. " +
            "Hech qachon kimyoviy pestitsid yoki gerbitsidning aniq dozasini tavsiya qilmang — faqat xavfsiz agrotexnik choralar va mahalliy agronom yoki fitopatolog bilan maslahatlashish zarurligini eslating. " +
            "Javobni lo'nda sarlavhalar va raqamlangan amaliy qadamlar bilan tuzing (120–250 so'z atrofida).",
        }
      );

      const answer = (response.text ?? "").trim();
      if (!answer) {
        return res.status(502).json({ error: "AI modelidan javob bo'sh qaytdi." });
      }

      return res.json({ answer });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/assistant] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Ekin Kasalligini Tekshirish (Multimodal Vision + Structured JSON)
  app.post("/api/ai/diagnose", async (req, res) => {
    try {
      const { imageBase64, mimeType, crop, symptoms, farm } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({ error: "Rasm ma'lumotlari yuborilmadi." });
      }

      const validMime =
        typeof mimeType === "string" && mimeType.startsWith("image/")
          ? mimeType
          : "image/jpeg";

      const ai = getGeminiClient();

      const textPrompt = [
        `Ekin turi: ${String(crop || "Noma'lum")}`,
        symptoms ? `Fermer kuzatgan belgilar: ${String(symptoms)}` : "Qo'shimcha belgilar kiritilmagan.",
        farm?.name ? `Xo'jalik: ${String(farm.name)} (${String(farm.location || "")})` : "",
        "Ushbu o'simlik/barg suratini diqqat bilan tahlil qiling. Agar suratda o'simlik aniq ko'rinmasa yoki rasm sifatsiz bo'lsa, buni ochiq ayting. Javobni faqat o'zbek tilida (lotin alifbosida) JSON shaklida qaytaring.",
      ]
        .filter(Boolean)
        .join("\n");

      const response = await generateWithFallback(
        ai,
        "gemini-4-hydrogen",
        "gemini-3.1-flash-lite",
        {
          parts: [
            {
              inlineData: {
                mimeType: validMime,
                data: imageBase64,
              },
            },
            {
              text: textPrompt,
            },
          ],
        },
        {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "Siz o'simliklar patologiyasi va agronomiya bo'yicha yordamchi AI tizimisiz. " +
            "Suratdagi barg, poya yoki mevadagi belgilarga asoslanib dastlabki ehtimoliy tahlil bering. " +
            "Bu laboratoriya tashxisi emasligini eslating. Kimyoviy dorilarning aniq dozasini yozmang; xavfsiz agrotexnik choralarni va diagnostika qadamlarini bering.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryTitle: {
                type: Type.STRING,
                description: "Qisqa tashxis sarlavhasi, masalan: Ehtimoliy un-shudring yoki azot yetishmovchiligi",
              },
              visualObservations: {
                type: Type.STRING,
                description: "Suratda ko'rinayotgan asosiy belgilar tavsifi",
              },
              possibleCauses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-4 ta ehtimoliy sabablar ro'yxati",
              },
              safeActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3-5 ta xavfsiz amaliy tavsiyalar",
              },
              confidenceNote: {
                type: Type.STRING,
                description: "Ishonchlilik darajasi va surat sifati haqida qisqa izoh",
              },
              agronomistWarning: {
                type: Type.STRING,
                description: "Mutaxassis yoki laboratoriya tekshiruvi haqida ogohlantirish",
              },
            },
            required: [
              "summaryTitle",
              "visualObservations",
              "possibleCauses",
              "safeActions",
              "confidenceNote",
              "agronomistWarning",
            ],
          },
        }
      );

      const raw = (response.text ?? "{}").trim();
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = {
          summaryTitle: "Dastlabki tahlil natijasi",
          visualObservations: raw,
          possibleCauses: [],
          safeActions: ["Mahalliy agronom bilan tasdiqlang."],
          confidenceNote: "Matn formatida qaytdi.",
          agronomistWarning: "Bu laboratoriya tashxisi emas.",
        };
      }

      return res.json({ result: parsed });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/diagnose] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Ovozli savolni matnga o'girish (Gemini Audio Transcription)
  app.post("/api/ai/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "Ovozli yozuv yuborilmadi." });
      }
      const validMime =
        typeof mimeType === "string" && mimeType.startsWith("audio/")
          ? mimeType.split(";")[0]
          : "audio/webm";

      const ai = getGeminiClient();
      const response = await generateWithFallback(
        ai,
        "gemini-3.5-transcribe",
        "gemini-3.1-flash-lite",
        {
          parts: [
            {
              inlineData: {
                mimeType: validMime,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe this farmer's speech accurately. If spoken in Uzbek, output clean Uzbek Latin script. Return only the transcribed text without extra commentary.",
            },
          ],
        }
      );

      const transcript = (response.text ?? "").trim();
      if (!transcript) {
        return res.status(422).json({ error: "Ovoz aniq eshitilmadi, qayta urinib ko'ring." });
      }
      return res.json({ text: transcript });
    } catch (err) {
      const message = formatFriendlyAiError(err);
      console.error("[/api/ai/transcribe] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // AI Javobni ovozda o'qib berish (Gemini TTS)
  app.post("/api/ai/tts", async (req, res) => {
    try {
      const rawText = String(req.body?.text ?? "").trim();
      if (!rawText) {
        return res.status(400).json({ error: "Ovoz chiqarish uchun matn bo'sh." });
      }
      const cleanText = rawText
        .replace(/[*_`#>]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1400);

      const ttsAi = getGeminiTtsClient();
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: "Clear, calm, helpful agricultural advisor speaking in Uzbek",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: "Ovozli javob yaratilmadi." });
      }
      return res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ovoz yaratishda xatolik.";
      console.error("[/api/ai/tts] error:", err);
      return res.status(500).json({ error: message });
    }
  });

  // Weather proxy (Open-Meteo current + 7-day forecast + ET0 + hourly frost/garmsel telemetry)
  app.get("/api/weather", async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return res.status(400).json({ error: "Koordinatalar noto'g'ri." });
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(
        lon
      )}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,et0_fao_evapotranspiration&timezone=auto&forecast_days=7`;

      const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!upstream.ok) {
        return res.status(502).json({ error: "Ob-havo xizmati javob bermadi." });
      }
      const data = await upstream.json();
      return res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Ob-havo yuklanmadi.";
      return res.status(500).json({ error: message });
    }
  });

  // Keyless Place Search / Geocoding proxy (Nominatim + Open-Meteo fallback)
  app.get("/api/geocode", async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) {
      return res.json({ results: [] });
    }

    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        q
      )}&countrycodes=uz&accept-language=uz,en,ru&addressdetails=1&limit=6`;
      const nomRes = await fetch(nomUrl, {
        headers: {
          "User-Agent": "TOMCHIAQL-Agronomy/1.0 (contact@tomchiaql.uz)",
        },
        signal: AbortSignal.timeout(7000),
      });
      if (nomRes.ok) {
        const nomData = await nomRes.json();
        if (Array.isArray(nomData) && nomData.length > 0) {
          const results = nomData.map((item: Record<string, any>) => ({
            id: String(item.place_id || Math.random()),
            name: String(item.display_name || q),
            lat: Number(item.lat),
            lon: Number(item.lon),
            boundingbox: Array.isArray(item.boundingbox)
              ? item.boundingbox.map(Number)
              : null,
          }));
          return res.json({ results });
        }
      }
    } catch (err) {
      console.warn("Nominatim geocode fallback triggered:", err);
    }

    try {
      const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=6&language=uz&format=json`;
      const omRes = await fetch(omUrl, { signal: AbortSignal.timeout(7000) });
      if (omRes.ok) {
        const omData = await omRes.json();
        const items = Array.isArray(omData.results) ? omData.results : [];
        const results = items.map((item: Record<string, any>) => ({
          id: String(item.id || Math.random()),
          name: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
          lat: Number(item.latitude),
          lon: Number(item.longitude),
          boundingbox: null,
        }));
        return res.json({ results });
      }
    } catch (err) {
      console.warn("Open-Meteo geocode failed:", err);
    }

    return res.json({ results: [] });
  });

  // Agronomic Library Book Search proxy (Google Books + Open Library fallback)
  app.get("/api/books/search", async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (!q) {
      return res.status(400).json({ error: "Qidiruv so'zi kiritilmadi." });
    }

    try {
      const gbUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
        q
      )}&maxResults=15&printType=books&orderBy=relevance`;
      const gbRes = await fetch(gbUrl, { signal: AbortSignal.timeout(8000) });
      if (gbRes.ok) {
        const gbJson = await gbRes.json();
        const items = Array.isArray(gbJson.items) ? gbJson.items : [];
        if (items.length > 0) {
          const books = items.map((item: Record<string, any>) => {
            const v = item.volumeInfo || {};
            const a = item.accessInfo || {};
            const sale = item.saleInfo || {};
            const pdf = a.pdf || {};
            return {
              id: String(item.id || Math.random()),
              title: String(v.title || "Nomsiz kitob"),
              authors: Array.isArray(v.authors) ? v.authors : ["Muallif ko'rsatilmagan"],
              publishedDate: String(v.publishedDate || ""),
              description: String(v.description || "").slice(0, 220),
              thumbnail: v.imageLinks?.thumbnail
                ? String(v.imageLinks.thumbnail).replace(/^http:/, "https:")
                : null,
              pdfLink: pdf.isAvailable && pdf.downloadLink ? String(pdf.downloadLink) : null,
              previewLink: v.previewLink ? String(v.previewLink) : null,
              buyLink: sale.buyLink ? String(sale.buyLink) : null,
              source: "Google Books",
            };
          });
          return res.json({ books, source: "Google Books" });
        }
      }
    } catch (err) {
      console.warn("Google Books fallback triggered:", err);
    }

    // Fallback to Open Library
    try {
      const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(
        q
      )}&fields=title,author_name,first_publish_year,cover_i,key&limit=15`;
      const olRes = await fetch(olUrl, { signal: AbortSignal.timeout(9000) });
      if (!olRes.ok) {
        throw new Error("Open Library xizmati javob bermadi.");
      }
      const olJson = await olRes.json();
      const docs = Array.isArray(olJson.docs) ? olJson.docs : [];
      const books = docs.map((d: Record<string, any>) => ({
        id: String(d.key || Math.random()),
        title: String(d.title || "Nomsiz kitob"),
        authors: Array.isArray(d.author_name) ? d.author_name.slice(0, 2) : ["Muallif ko'rsatilmagan"],
        publishedDate: d.first_publish_year ? String(d.first_publish_year) : "",
        description: "",
        thumbnail: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
        pdfLink: null,
        previewLink: d.key ? `https://openlibrary.org${d.key}` : null,
        buyLink: null,
        source: "Open Library",
      }));
      return res.json({ books, source: "Open Library" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Kitob katalogiga ulanib bo'lmadi.";
      return res.status(502).json({ error: message });
    }
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath, { index: false }));
    app.get("*", (req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
        const proto = forwardedProto || req.protocol || "https";
        const host = req.get("host");
        const requestOrigin = host ? `${proto}://${host}` : process.env.APP_URL || "https://tomchiaql.onrender.com";
        let html = fs.readFileSync(indexFile, "utf8");
        html = html.replace(/https:\/\/tomchiaql\.onrender\.com/g, requestOrigin.replace(/\/$/, ""));
        res.type("html").send(html);
      } else {
        res.status(404).send("Build files not found.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`TOMCHIAQL server running at http://0.0.0.0:${port}`);
  });
}

startServer();
