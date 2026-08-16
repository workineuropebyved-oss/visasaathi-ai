import { GoogleGenAI } from "@google/genai"

export const GEMINI_MODEL = "gemini-2.5-flash"

let client: GoogleGenAI | null = null

export function getGeminiClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY

    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY is not set. Add it to .env.local to use the AI Immigration Chat."
      )
    }

    client = new GoogleGenAI({ apiKey })
  }

  return client
}