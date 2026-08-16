import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ChatPanel } from "@/components/dashboard/chat-panel"

export const metadata: Metadata = {
  title: "AI Immigration Chat",
}

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>
}) {
  const { c: activeConversationId } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: conversations } = await supabase
    .from("chat_conversations")
    .select("id, title, updated_at")
    .eq("user_id", user!.id)
    .order("updated_at", { ascending: false })
    .limit(30)

  let initialMessages: { role: "user" | "assistant"; content: string }[] = []

  if (activeConversationId) {
    const { data: messages } = await supabase
      .from("chat_messages")
      .select("role, content")
      .eq("conversation_id", activeConversationId)
      .order("created_at")

    initialMessages = messages ?? []
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          AI Immigration Chat
        </h1>
        <p className="mt-1 text-muted-foreground">
          Ask about visas, timelines, or documentation.
        </p>
      </div>

      <ChatPanel
        key={activeConversationId ?? "new"}
        conversations={(conversations ?? []).map((c) => ({
          id: c.id,
          title: c.title,
          updatedAt: c.updated_at,
        }))}
        activeConversationId={activeConversationId ?? null}
        initialMessages={initialMessages}
      />
    </div>
  )
}
