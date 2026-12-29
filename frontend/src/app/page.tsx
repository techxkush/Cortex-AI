"use client";

import { useEffect, useState } from "react";

export default function Home() {
  const [status, setStatus] = useState("Connecting...");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/health`
        );

        if (!response.ok) {
          throw new Error("Backend request failed");
        }

        const data = await response.json();

        setStatus("Connected");
        setMessage(data.service || "Backend responding successfully");
      } catch {
        setStatus("Connection Failed");
        setMessage("Unable to connect to CORTEX backend.");
      }
    };

    checkBackend();
  }, []);

  return (
    <main className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
      <div className="text-center space-y-5">
        <h1 className="text-5xl font-bold tracking-widest">
          CORTEX
        </h1>

        <p className="text-zinc-400">
          Personal AI Operating System
        </p>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <p className="text-sm text-zinc-400">
            Backend Status
          </p>

          <h2 className="text-2xl font-semibold mt-2">
            {status}
          </h2>

          <p className="text-sm text-zinc-400 mt-2">
            {message}
          </p>
        </div>
      </div>
    </main>
  );
}