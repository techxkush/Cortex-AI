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

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [deletingConversationId, setDeletingConversationId] =
    useState<string | null>(null);

  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Authentication
  const getAccessToken = async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error || !session) {
      router.replace("/login");
      throw new Error("Authentication required");
    }

    return session.access_token;
  };

  // API request helper
  const apiRequest = async (
    endpoint: string,
    options: RequestInit = {}
  ) => {
    const token = await getAccessToken();

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || "API request failed");
    }

    return response.json();
  };

  // Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // Fetch conversations
  const fetchConversations = async () => {
    try {
      const data = await apiRequest("/conversations");
      setConversations(data.conversations || []);
    } catch (error) {
      console.error("Conversation fetch error:", error);
    }
  };

  // Load conversation
  const loadConversation = async (id: string) => {
    setHistoryLoading(true);

    try {
      const data = await apiRequest(
        `/conversations/${id}/messages`
      );

      const loadedMessages: Message[] = (data.messages || [])
        .filter(
          (msg: Message) =>
            msg.role === "user" || msg.role === "assistant"
        )
        .map((msg: Message) => ({
          role: msg.role,
          content: msg.content,
        }));

      setMessages(loadedMessages);
      setConversationId(id);
    } catch (error) {
      console.error("Message fetch error:", error);
      alert("Unable to load conversation.");
    } finally {
      setHistoryLoading(false);
    }
  };

  // Initialize user
  useEffect(() => {
    const initializeUser = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error || !user) {
          router.replace("/login");
          return;
        }

        setUserId(user.id);

        await apiRequest("/profile", {
          method: "POST",
        });

        const data = await apiRequest("/conversations");
        const conversationData = data.conversations || [];

        setConversations(conversationData);

        if (conversationData.length > 0) {
          await loadConversation(conversationData[0].id);
        } else {
          setHistoryLoading(false);
        }
      } catch (error) {
        console.error("Initialization error:", error);
        setHistoryLoading(false);
      }
    };

    initializeUser();
  }, [router]);

  // Send message with streaming and typewriter effect
  const sendMessage = async () => {
    if (!message.trim() || loading || !userId) return;

    const userMessage = message.trim();

    setMessage("");
    setLoading(true);

    let activeConversationId = conversationId;

    try {
      // Create conversation if needed
      if (!activeConversationId) {
        const data = await apiRequest("/conversations", {
          method: "POST",
          body: JSON.stringify({
            title: userMessage.slice(0, 50),
          }),
        });

        activeConversationId = data.conversation.id;

        setConversationId(activeConversationId);

        setConversations((prev) => [
          data.conversation,
          ...prev,
        ]);
      }

      // Save user message
      await apiRequest(
        `/conversations/${activeConversationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            role: "user",
            content: userMessage,
          }),
        }
      );

      const updatedHistory: Message[] = [
        ...messages,
        {
          role: "user",
          content: userMessage,
        },
      ];

      // Show user message and empty assistant message
      setMessages([
        ...updatedHistory,
        {
          role: "assistant",
          content: "",
        },
      ]);

      const token = await getAccessToken();

      // Connect to streaming API
      const response = await fetch(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          history: updatedHistory,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to connect to CORTEX streaming API");
      }

      if (!response.body) {
        throw new Error("Streaming response body unavailable");
      }

      // Read stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let assistantResponse = "";
      let displayedResponse = "";
      let streamDone = false;

      // Read chunks from Gemini
      while (!streamDone) {
        const { value, done } = await reader.read();

        streamDone = done;

        const chunk = decoder.decode(value, {
          stream: !done,
        });

        if (!chunk) continue;

        assistantResponse += chunk;

        // Detect backend error
        if (assistantResponse.includes("[CORTEX_ERROR]")) {
          throw new Error("CORTEX response generation failed");
        }

        // Typewriter effect
        for (const character of chunk) {
          displayedResponse += character;

          setMessages([
            ...updatedHistory,
            {
              role: "assistant",
              content: displayedResponse,
            },
          ]);

          // Typing speed: approximately 60 characters per second
          await new Promise((resolve) =>
            setTimeout(resolve, 5)
          );
        }
      }

      if (!assistantResponse.trim()) {
        throw new Error("CORTEX returned an empty response");
      }

      // Save complete assistant response
      await apiRequest(
        `/conversations/${activeConversationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            role: "assistant",
            content: assistantResponse,
          }),
        }
      );

      await fetchConversations();

    } catch (error) {
      console.error("Chat streaming error:", error);

      setMessages((prev) => {
        const updated = [...prev];
        const lastMessage = updated[updated.length - 1];

        if (lastMessage?.role === "assistant") {
          lastMessage.content =
            lastMessage.content ||
            "Something went wrong. Please try again.";
        } else {
          updated.push({
            role: "assistant",
            content: "Something went wrong. Please try again.",
          });
        }

        return updated;
      });

    } finally {
      setLoading(false);
    }
  };

  // New chat
  const clearChat = () => {
    if (loading) return;

    setMessages([]);
    setMessage("");
    setConversationId(null);
  };

  // Delete conversation
  const deleteConversation = async (id: string) => {
    if (deletingConversationId || loading) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation? This action cannot be undone."
    );

    if (!confirmed) return;

    setDeletingConversationId(id);

    try {
      await apiRequest(`/conversations/${id}`, {
        method: "DELETE",
      });

      setConversations((prev) =>
        prev.filter((conversation) => conversation.id !== id)
      );

      if (conversationId === id) {
        setMessages([]);
        setMessage("");
        setConversationId(null);
      }
    } catch (error) {
      console.error("Delete conversation error:", error);
      alert("Failed to delete conversation. Please try again.");
    } finally {
      setDeletingConversationId(null);
    }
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
            disabled={loading}
            className="w-full rounded-xl bg-white text-black py-3 font-semibold hover:bg-zinc-200 transition disabled:opacity-40"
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
            <div
              key={conversation.id}
              className={`group flex items-center gap-1 rounded-lg transition ${
                conversationId === conversation.id
                  ? "bg-zinc-800"
                  : "hover:bg-zinc-900"
              }`}
            >
              <button
                onClick={() => loadConversation(conversation.id)}
                disabled={!!deletingConversationId || loading}
                className={`flex-1 min-w-0 text-left px-3 py-3 rounded-lg text-sm truncate transition ${
                  conversationId === conversation.id
                    ? "text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {conversation.title}
              </button>

              <button
                onClick={() => deleteConversation(conversation.id)}
                disabled={!!deletingConversationId || loading}
                title="Delete conversation"
                aria-label={`Delete ${conversation.title}`}
                className="shrink-0 mr-2 p-2 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition opacity-100 sm:opacity-0 sm:group-hover:opacity-100 disabled:opacity-40"
              >
                {deletingConversationId === conversation.id ? (
                  <span className="text-xs">...</span>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v5" />
                    <path d="M14 11v5" />
                  </svg>
                )}
              </button>
            </div>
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

                      {loading &&
                        msg.role === "assistant" &&
                        index === messages.length - 1 && (
                          <span className="inline-block w-1.5 h-4 bg-white ml-1 animate-pulse align-middle" />
                        )}
                    </div>
                  </div>
                </div>
              ))}

              {loading &&
                messages[messages.length - 1]?.role !== "assistant" && (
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