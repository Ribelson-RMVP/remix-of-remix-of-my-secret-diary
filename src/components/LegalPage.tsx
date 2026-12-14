import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LEGAL } from "../lib/legal";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
        <nav className="mb-8 flex flex-wrap gap-4 text-sm">
          <Link to="/" className="underline underline-offset-4">← Voltar à app</Link>
          <Link to="/privacidade" className="underline underline-offset-4">Privacidade</Link>
          <Link to="/termos" className="underline underline-offset-4">Termos</Link>
        </nav>
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {LEGAL.appName} · Última atualização: {LEGAL.updated}
        </p>
        <div className="mt-8 space-y-6 leading-relaxed [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">
          {children}
        </div>
      </div>
    </main>
  );
}
