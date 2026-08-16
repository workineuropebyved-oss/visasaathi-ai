import { createClient } from "@/lib/supabase/server"
import { getGeminiClient, GEMINI_MODEL } from "@/lib/gemini"
import { buildSystemPrompt, type PathwaySummary } from "@/lib/chat-context"

const MAX_MESSAGE_LENGTH = 4000

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return new Response("Unauthorized", { status: 401 })
  }

  let body: { message?: unknown; conversationId?: unknown }
  try {
    body = await request.json()
  } catch {
    return new Response("Invalid request body", { status: 400 })
  }

  const message = typeof body.message === "string" ? body.message.trim() : ""
  const requestedConversationId =
    typeof body.conversationId === "string" ? body.conversationId : undefined

  if (!message) {
    return new Response("Message is required", { status: 400 })
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return new Response(
      `Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`,
      { status: 400 }
    )
  }

  let conversationId = requestedConversationId

  if (!conversationId) {
    const { data: conversation, error: conversationError } = await supabase
      .from("chat_conversations")
      .insert({ user_id: user.id, title: message.slice(0, 60) })
      .select("id")
      .single()

    if (conversationError || !conversation) {
      return new Response(
        conversationError?.message ?? "Could not start conversation",
        { status: 500 }
      )
    }
    conversationId = conversation.id
  }

  const { data: priorMessages, error: priorMessagesError } = await supabase
    .from("chat_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at")

  if (priorMessagesError) {
    return new Response(priorMessagesError.message, { status: 500 })
  }

  const { error: userMessageError } = await supabase
    .from("chat_messages")
    .insert({ conversation_id: conversationId, role: "user", content: message })

  if (userMessageError) {
    return new Response(userMessageError.message, { status: 500 })
  }

  const [{ data: profile }, { data: pathways }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("visa_pathways")
      .select(
        "name, category, summary, processing_time_min_months, processing_time_max_months, salary_min_usd, salary_max_usd, countries(name)"
      )
      .eq("is_active", true),
  ])

  const systemInstruction = buildSystemPrompt(
    profile ?? null,
    (pathways ?? []) as unknown as PathwaySummary[]
  )

  const contents = [
    ...(priorMessages ?? []).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ]

  const finalConversationId = conversationId

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      let fullText = ""

      try {
        const ai = getGeminiClient()
        const result = await ai.models.generateContentStream({
          model: GEMINI_MODEL,
          contents,
          config: { systemInstruction },
        })

        for await (const chunk of result) {
          const text = chunk.text
          if (text) {
            fullText += text
            controller.enqueue(encoder.encode(text))
          }
        }
      } catch (err) {
        console.error("========== GEMINI ERROR ==========")
        console.error(err)
        console.error("==================================")

        const fallback =
          "\n\n[The AI advisor is unavailable right now. Please try again in a moment.]"

        controller.enqueue(encoder.encode(fallback))
      } finally {
        controller.close()

        if (fullText) {
          await supabase.from("chat_messages").insert({
            conversation_id: finalConversationId,
            role: "assistant",
            content: fullText,
          })
        }
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Conversation-Id": finalConversationId,
    },
  })
}