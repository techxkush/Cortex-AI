"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleAuth = async () => {
    setLoading(true);
    setMessage("");

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        router.push("/dashboard");
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        setMessage(
          "Account created! Check your email for confirmation."
        );
      }
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
        <h1 className="text-3xl font-bold tracking-widest text-center">
          CORTEX
        </h1>

        <p className="text-center text-zinc-400 mt-2 mb-8">
          Your Personal AI Operating System
        </p>

        <div className="flex rounded-lg bg-zinc-800 p-1 mb-6">
          <button
            onClick={() => {
              setIsLogin(true);
              setMessage("");
            }}
            className={`w-1/2 py-2 rounded-md ${
              isLogin ? "bg-white text-black" : "text-zinc-400"
            }`}
          >
            Login
          </button>

          <button
            onClick={() => {
              setIsLogin(false);
              setMessage("");
            }}
            className={`w-1/2 py-2 rounded-md ${
              !isLogin ? "bg-white text-black" : "text-zinc-400"
            }`}
          >
            Sign Up
          </button>
        </div>

        <div className="space-y-4">
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 outline-none focus:border-white"
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 outline-none focus:border-white"
          />

          <button
            onClick={handleAuth}
            disabled={loading || !email || !password}
            className="w-full rounded-lg bg-white p-3 font-semibold text-black hover:bg-zinc-200 disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : isLogin
              ? "Login"
              : "Create Account"}
          </button>

          {message && (
            <p className="text-center text-sm text-zinc-300">
              {message}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}