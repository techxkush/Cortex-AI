"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
  const initializeUser = async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      router.replace("/login");
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name:
            user.user_metadata?.full_name ||
            user.email?.split("@")[0] ||
            "CORTEX User",
        },
        { onConflict: "id" }
      );

    if (profileError) {
      console.error("Profile creation failed:", profileError.message);
      return;
    }

    setUserId(user.id);
  };

  initializeUser();
}, [router]);

  const sendMessage = async () => {
    if (!message.trim() || loading || !userId) return;

    const userMessage = message.trim();

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
            body: JSON.stringify({
                history: [
                    ...messages,
                    { role: "user", content: userMessage },
                ],
            }),
        }
      );

      if (!res.ok) {
        throw new Error("Failed to get AI response");
      }

      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.response,
        },
      ]);
    } catch (error) {
      console.error(error);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([]);
    setMessage("");
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white flex flex-col">

      <header className="border-b border-zinc-800 px-8 py-5 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-widest">
            CORTEX
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Your Personal AI Assistant
          </p>
        </div>

        <button
          onClick={clearChat}
          className="text-sm text-zinc-400 hover:text-white"
        >
          Clear Chat
        </button>
      </header>

      <section className="flex-1 w-full max-w-4xl mx-auto px-5 py-8">

        {messages.length === 0 && (
          <div className="text-center mt-32">
            <h2 className="text-3xl font-semibold">
              How can I help you today?
            </h2>
            <p className="text-zinc-500 mt-3">
              Ask CORTEX anything.
            </p>
          </div>
        )}

        <div className="space-y-6">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`flex ${
                msg.role === "user"
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-4 ${
                  msg.role === "user"
                    ? "bg-zinc-800 text-white"
                    : "bg-[#18181b] border border-zinc-800 text-zinc-200"
                }`}
              >
                <p className="text-xs text-zinc-500 mb-2">
                  {msg.role === "user" ? "YOU" : "CORTEX"}
                </p>

                <div className="text-sm leading-7 prose prose-invert max-w-none">
                  <ReactMarkdown>
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-sm text-zinc-400 animate-pulse">
              CORTEX is thinking...
            </div>
          )}

          <div ref={bottomRef} />
        </div>

      </section>

      <footer className="sticky bottom-0 bg-[#09090b] border-t border-zinc-800 p-5">
        <div className="max-w-4xl mx-auto flex gap-3 items-end">

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message CORTEX..."
            rows={1}
            className="flex-1 resize-none rounded-xl bg-zinc-900 border border-zinc-700 p-4 outline-none focus:border-zinc-400"
          />

          <button
            onClick={sendMessage}
            disabled={loading || !message.trim() || !userId}
            className="rounded-xl bg-white text-black px-6 py-4 font-semibold disabled:opacity-40"
          >
            Send
          </button>

        </div>

        <p className="text-center text-xs text-zinc-600 mt-3">
          CORTEX can make mistakes. Verify important information.
        </p>
      </footer>

    </main>
  );
}
