"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // Fetch conversation list
  const fetchConversations = async (id: string) => {
    const { data, error } = await supabase
      .from("conversations")
      .select("id, title, updated_at")
      .eq("user_id", id)
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Conversation fetch error:", error.message);
      return;
    }

    setConversations(data || []);
  };

  // Load messages from selected conversation
  const loadConversation = async (id: string) => {
    setHistoryLoading(true);

    const { data, error } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Message fetch error:", error.message);
      setHistoryLoading(false);
      return;
    }

    const loadedMessages: Message[] = (data || [])
      .filter(
        (msg) => msg.role === "user" || msg.role === "assistant"
      )
      .map((msg) => ({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      }));

    setMessages(loadedMessages);
    setConversationId(id);
    setHistoryLoading(false);
  };

  // Initialize user and profile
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

      const { data: conversationData, error: conversationError } =
        await supabase
          .from("conversations")
          .select("id, title, updated_at")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false });

      if (conversationError) {
        console.error(conversationError.message);
      } else {
        setConversations(conversationData || []);

        // Automatically load latest conversation
        if (conversationData && conversationData.length > 0) {
          await loadConversation(conversationData[0].id);
        } else {
          setHistoryLoading(false);
        }
      }
    };

    initializeUser();
  }, [router]);

  // Send message
  const sendMessage = async () => {
    if (!message.trim() || loading || !userId) return;

    const userMessage = message.trim();

    setMessage("");
    setLoading(true);

    let activeConversationId = conversationId;

    try {
      // Create new conversation if needed
      if (!activeConversationId) {
        const { data: conversation, error } = await supabase
          .from("conversations")
          .insert({
            user_id: userId,
            title: userMessage.slice(0, 50),
          })
          .select("id, title, updated_at")
          .single();

        if (error) throw error;

        activeConversationId = conversation.id;
        setConversationId(activeConversationId);

        setConversations((prev) => [
          conversation,
          ...prev,
        ]);
      }

      if (!activeConversationId) {
        throw new Error("Conversation could not be created.");
      }

      // Save user message
      const { error: userError } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeConversationId,
          role: "user",
          content: userMessage,
        });

      if (userError) throw userError;

      const updatedHistory = [
        ...messages,
        {
          role: "user" as const,
          content: userMessage,
        },
      ];

      setMessages(updatedHistory);

      // Get AI response
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            history: updatedHistory,
          }),
        }
      );

      if (!res.ok) {
        throw new Error("Failed to get AI response");
      }

      const data = await res.json();

      // Save assistant response
      const { error: assistantError } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeConversationId,
          role: "assistant",
          content: data.response,
        });

      if (assistantError) {
        console.error("Assistant save error:", assistantError.message);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.response,
        },
      ]);

      // Update conversation timestamp
      await supabase
        .from("conversations")
        .update({
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeConversationId);

      await fetchConversations(userId);

    } catch (error) {
      console.error("Chat error:", error);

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

  // New chat
  const clearChat = () => {
    setMessages([]);
    setMessage("");
    setConversationId(null);
  };

  // Keyboard controls
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <main className="h-screen bg-[#09090b] text-white flex overflow-hidden">

      {/* SIDEBAR */}
      <aside className="w-72 shrink-0 border-r border-zinc-800 bg-[#0c0c0e] flex flex-col">

        <div className="p-6 border-b border-zinc-800">
          <h1 className="text-2xl font-bold tracking-widest">
            CORTEX
          </h1>

          <p className="text-xs text-zinc-500 mt-1">
            Your Personal AI Assistant
          </p>
        </div>

        <div className="p-4">
          <button
            onClick={clearChat}
            className="w-full rounded-xl bg-white text-black py-3 font-semibold hover:bg-zinc-200 transition"
          >
            + New Chat
          </button>
        </div>

        <div className="px-4 pb-2">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            Recent Conversations
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-3 space-y-1">

          {historyLoading && (
            <p className="text-sm text-zinc-500 px-3 py-4">
              Loading history...
            </p>
          )}

          {!historyLoading && conversations.length === 0 && (
            <p className="text-sm text-zinc-600 px-3 py-4">
              No conversations yet.
            </p>
          )}

          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              onClick={() => loadConversation(conversation.id)}
              className={`w-full text-left px-3 py-3 rounded-lg text-sm truncate transition ${
                conversationId === conversation.id
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
              }`}
            >
              {conversation.title}
            </button>
          ))}

        </div>

        <div className="border-t border-zinc-800 p-4">
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              router.replace("/login");
            }}
            className="text-sm text-zinc-500 hover:text-white transition"
          >
            Log out
          </button>
        </div>

      </aside>

      {/* MAIN CHAT */}
      <section className="flex-1 flex flex-col min-w-0">

        <header className="border-b border-zinc-800 px-8 py-5">
          <h2 className="font-semibold text-lg">
            {conversationId
              ? conversations.find((c) => c.id === conversationId)?.title ||
                "CORTEX Chat"
              : "New Conversation"}
          </h2>
        </header>

        <div className="flex-1 overflow-y-auto">

          <div className="max-w-4xl mx-auto px-5 py-8">

            {messages.length === 0 && !historyLoading && (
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
          </div>
        </div>

        {/* INPUT */}
        <footer className="bg-[#09090b] border-t border-zinc-800 p-5">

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

      </section>

    </main>
  );
}