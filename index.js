import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

const app = express();
const upload = multer();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const GEMINI_MODEL = "gemini-2.5-flash";

app.use(express.json());

/* ================= HELPER ================= */

function extractText(response) {
    return response.candidates?.[0]?.content?.parts?.[0]?.text || null;
}

async function generateWithRetry(contents, retries = 3) {
    try {
        return await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents
        });
    } catch (e) {
        const status = e.status || e?.error?.code;

        console.error("Gemini Error:", e);

        if (retries > 0 && status === 503) {
            const delay = (4 - retries) * 2000;
            console.log(`Retrying in ${delay}ms...`);
            await new Promise(r => setTimeout(r, delay));
            return generateWithRetry(contents, retries - 1);
        }

        throw e;
    }
}

//API untuk prompt text

app.post('/generate-text', async (req, res) => {
    const prompt = req.body?.prompt;

    if (!prompt) {
        return res.status(400).json({ message: "Prompt wajib diisi" });
    }

    try {
        const response = await generateWithRetry([
            {
                role: "user",
                parts: [{ text: prompt }]
            }
        ]);

        const text = extractText(response);

        if (!text) {
            return res.status(500).json({ message: "No response from AI" });
        }

        res.status(200).json({ result: text });

    } catch (e) {
        res.status(500).json({
            message: e.message,
            code: e.status || "UNKNOWN"
        });
    }
});

//API untuk prompt image

app.post('/generate-from-image', upload.single("image"), async (req, res) => {
    const prompt = req.body?.prompt;

    if (!req.file) {
        return res.status(400).json({ message: "Image wajib diupload" });
    }

    const base64Image = req.file.buffer.toString("base64");

    try {
        const response = await generateWithRetry([
            {
                role: "user",
                parts: [
                    { text: prompt || "Jelaskan gambar ini" },
                    {
                        inlineData: {
                            data: base64Image,
                            mimeType: req.file.mimetype
                        }
                    }
                ]
            }
        ]);

        const text = extractText(response);

        res.status(200).json({ result: text });

    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

//API untuk prompt document

app.post('/generate-from-document', upload.single("document"), async (req, res) => {
    const prompt = req.body?.prompt;

    if (!req.file) {
        return res.status(400).json({ message: "Document wajib diupload" });
    }

    const base64Doc = req.file.buffer.toString("base64");

    try {
        const response = await generateWithRetry([
            {
                role: "user",
                parts: [
                    { text: prompt || "Tolong buatkan ringkasan dari dokumen berikut." },
                    {
                        inlineData: {
                            data: base64Doc,
                            mimeType: req.file.mimetype
                        }
                    }
                ]
            }
        ]);

        const text = extractText(response);

        res.status(200).json({ result: text });

    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

//API untuk prompt audio

app.post('/generate-from-audio', upload.single("audio"), async (req, res) => {
    const prompt = req.body?.prompt;

    if (!req.file) {
        return res.status(400).json({ message: "Audio wajib diupload" });
    }

    const base64Audio = req.file.buffer.toString("base64");

    try {
        const response = await generateWithRetry([
            {
                role: "user",
                parts: [
                    { text: prompt || "Tolong buatkan transkrip dari audio berikut." },
                    {
                        inlineData: {
                            data: base64Audio,
                            mimeType: req.file.mimetype
                        }
                    }
                ]
            }
        ]);

        const text = extractText(response);

        res.status(200).json({ result: text });

    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

//Menjalankan server

const PORT = 3000;

app.listen(PORT, () => {
    console.log(`🚀 Server jalan di http://localhost:${PORT}`);
});