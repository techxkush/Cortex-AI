"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Dashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email ?? "");
      setLoading(false);
    };

    checkUser();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center">
        Loading CORTEX...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white p-8">
      <header className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-widest">CORTEX</h1>

        <button
          onClick={handleLogout}
          className="rounded-lg bg-white px-5 py-2 text-black font-semibold"
        >
          Logout
        </button>
      </header>

      <section className="mt-20">
        <p className="text-zinc-400">PERSONAL AI OPERATING SYSTEM</p>

        <h2 className="mt-3 text-4xl font-bold">
          Welcome to CORTEX.
        </h2>

        <p className="mt-3 text-zinc-400">
          {email}
        </p>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {["AI Assistant", "Tasks", "Projects", "Memory"].map((item) => (
            <div
              key={item}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-6"
            >
              <h3 className="text-xl font-semibold">{item}</h3>
              <p className="mt-2 text-sm text-zinc-500">
                Coming soon
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}