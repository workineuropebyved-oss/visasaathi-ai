"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PlusIcon, SendIcon, SparklesIcon, TrashIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"

export interface ChatMessageData {
  role: "user" | "assistant"
  content: string
}

export interface ChatConversationSummary {
  id: string
  title: string
  updatedAt: string
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" })
}

export function ChatPanel({
  conversations,
  activeConversationId,
  initialMessages,
}: {
  conversations: ChatConversationSummary[]
  activeConversationId: string | null
  initialMessages: ChatMessageData[]
}) {
  const router = useRouter()
  const [conversationId, setConversationId] = useState(activeConversationId)
  const [messages, setMessages] = useState<ChatMessageData[]>(initialMessages)
  const [input, setInput] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  async function handleSend() {
    const text = input.trim()
    if (!text || isStreaming) return

    setInput("")
    setError(null)
    setMessages((prev) => [
      ...prev,
      { role: "user", content: text },
      { role: "assistant", content: "" },
    ])
    setIsStreaming(true)

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, conversationId }),
      })

      if (!response.ok || !response.body) {
        throw new Error((await response.text()) || "Something went wrong")
      }

      const newConversationId = response.headers.get("X-Conversation-Id")
      if (newConversationId && newConversationId !== conversationId) {
        setConversationId(newConversationId)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let assistantText = ""

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        assistantText += decoder.decode(value, { stream: true })
        setMessages((prev) => {
          const next = prev.slice()
          next[next.length - 1] = { role: "assistant", content: assistantText }
          return next
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong")
      setMessages((prev) => prev.slice(0, -1))
    } finally {
      setIsStreaming(false)
      router.refresh()
    }
  }

  async function handleDeleteConversation(id: string) {
    if (!window.confirm("Delete this conversation? This can't be undone.")) return

    setIsDeleting(true)
    const supabase = createClient()
    await supabase.from("chat_conversations").delete().eq("id", id)
    setIsDeleting(false)

    if (id === conversationId) {
      router.push("/dashboard/chat")
    } else {
      router.refresh()
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div className="flex flex-col gap-2">
        <Button
          variant="outline"
          className="justify-start"
          onClick={() => router.push("/dashboard/chat")}
        >
          <PlusIcon data-icon="inline-start" />
          New chat
        </Button>
        <div className="flex flex-col gap-1">
          {conversations.map((c) => (
            <div key={c.id} className="group/conv flex items-center gap-1">
              <Link
                href={`/dashboard/chat?c=${c.id}`}
                className={cn(
                  "flex-1 truncate rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  c.id === conversationId && "bg-muted font-medium text-foreground"
                )}
              >
                {c.title}
                <span className="block text-xs text-muted-foreground">
                  {formatDate(c.updatedAt)}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete conversation"
                className="opacity-0 group-hover/conv:opacity-100"
                disabled={isDeleting}
                onClick={() => handleDeleteConversation(c.id)}
              >
                <TrashIcon />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Alert>
          <AlertDescription>
            Answers are grounded in VisaSaathi&apos;s own pathway data, which is
            illustrative. Always verify specific numbers with the destination
            country&apos;s official immigration website. This isn&apos;t legal advice.
          </AlertDescription>
        </Alert>

        <div className="flex min-h-[400px] flex-col gap-3 overflow-y-auto rounded-xl border border-border/60 p-4">
          {messages.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
              <SparklesIcon className="size-6" />
              <p className="text-sm">
                Ask about visa pathways, timelines, documentation, or your own
                eligibility.
              </p>
            </div>
          )}
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                "max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap",
                message.role === "user"
                  ? "self-end bg-primary text-primary-foreground"
                  : "self-start bg-muted text-foreground"
              )}
            >
              {message.content || (isStreaming && index === messages.length - 1 ? "…" : "")}
            </div>
          ))}
          <div ref={scrollRef} />
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder="Ask the AI Immigration Advisor…"
            rows={2}
            disabled={isStreaming}
            className="flex-1"
          />
          <Button onClick={handleSend} disabled={isStreaming || !input.trim()}>
            <SendIcon data-icon="inline-start" />
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}
