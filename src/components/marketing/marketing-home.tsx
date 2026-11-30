"use client";

import { PouMark } from "@/components/brand/pou-mark";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const NAV = [
  { href: "#product", label: "Product" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#about", label: "About" },
] as const;

const CAPABILITIES = [
  {
    title: "Intelligent mail",
    lead: "Stay on top of every important conversation.",
    body: "Connect a mailbox, read and search conversations, summarize a long thread, draft a reply, and send through an account you have authorized.",
  },
  {
    title: "Calendar",
    lead: "Keep every commitment in view.",
    body: "See the schedule for the active executive, create and update meetings, and keep upcoming commitments next to the rest of the work.",
  },
  {
    title: "Tasks and follow-ups",
    lead: "Turn conversations into action.",
    body: "Create tasks, track deadlines, and keep follow-ups on a board so a promise in an email does not disappear into the thread.",
  },
  {
    title: "Contacts",
    lead: "Keep the people behind the work connected.",
    body: "Organize contacts in the workspace and keep names, roles, and addresses next to the mail and meetings they belong to.",
  },
  {
    title: "Pöü Agent",
    lead: "An assistant that works from the workspace, not from a blank chat.",
    body: "Ask Pöü to summarize what is in front of you, look through workspace records, prepare a reply, and carry out actions you approve.",
  },
] as const;

export function MarketingHome() {
  const [open, setOpen] = useState(false);

  function close() {
    setOpen(false);
  }

  return (
    <div className="marketing-site min-h-full scroll-smooth bg-[#F7F6FA] text-[#292536]">
      <header className="sticky top-0 z-40 border-b border-[#EAE7F0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Pöü home">
            <PouMark className="h-8 w-8" />
            <span className="text-lg font-semibold tracking-tight text-[#292536]">Pöü</span>
          </Link>
          <nav className="ml-auto hidden items-center gap-6 text-sm text-[#777183] md:flex" aria-label="Primary">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-[#292536]">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-2 md:ml-6 md:flex">
            <Link
              href="/login"
              className="rounded-full px-3 py-2 text-sm font-medium text-[#292536] hover:bg-[#EEE8FA]"
            >
              Log in
            </Link>
            <Link
              href="/login"
              className="rounded-full bg-[#6842C2] px-4 py-2 text-sm font-medium text-white hover:bg-[#4E2C9C]"
            >
              Get started
            </Link>
          </div>
          <button
            type="button"
            className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#292536] hover:bg-[#EEE8FA] md:hidden"
            aria-expanded={open}
            aria-controls="marketing-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
        {open ? (
          <nav id="marketing-menu" className="border-t border-[#EAE7F0] bg-white px-4 py-3 md:hidden" aria-label="Mobile">
            <ul className="space-y-1 text-sm">
              {NAV.map((item) => (
                <li key={item.href}>
                  <a href={item.href} onClick={close} className="block rounded-lg px-2 py-2 hover:bg-[#F7F6FA]">
                    {item.label}
                  </a>
                </li>
              ))}
              <li className="flex gap-2 pt-2">
                <Link href="/login" className="flex-1 rounded-full border border-[#EAE7F0] px-3 py-2 text-center font-medium">
                  Log in
                </Link>
                <Link href="/login" className="flex-1 rounded-full bg-[#6842C2] px-3 py-2 text-center font-medium text-white">
                  Get started
                </Link>
              </li>
            </ul>
          </nav>
        ) : null}
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#6842C2]">Executive workspace</p>
            <h1 className="mt-3 break-words text-3xl font-semibold leading-tight tracking-tight text-[#292536] sm:text-5xl">
              Your executive operations, intelligently managed.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#777183]">
              From important emails and meetings to tasks, follow-ups, and business relationships, Pöü brings the work into one workspace so you can stay organized and get more done.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="rounded-full bg-[#6842C2] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#4E2C9C]"
              >
                Get started
              </Link>
              <a
                href="#product"
                className="rounded-full border border-[#EAE7F0] bg-white px-5 py-2.5 text-sm font-medium text-[#292536] hover:border-[#6842C2]/30"
              >
                Explore Pöü
              </a>
            </div>
          </div>
          <ProductPreview />
        </section>

        <section className="border-y border-[#EAE7F0] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
              Running executive operations shouldn&apos;t mean managing endless disconnected tools.
            </h2>
            <p className="mt-4 max-w-2xl text-[#777183]">
              Important conversations, upcoming commitments, and everyday responsibilities deserve more than scattered applications and manual follow-ups.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                "Mail, calendars, and notes live in different places.",
                "Follow-ups depend on someone remembering them.",
                "Switching tools becomes the work.",
              ].map((item) => (
                <li key={item} className="rounded-2xl border border-[#EAE7F0] bg-[#F7F6FA] p-4 text-sm leading-relaxed text-[#292536]">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="product" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            One workspace. Multiple executives. Complete control.
          </h2>
          <p className="mt-4 max-w-2xl text-[#777183]">
            Pöü is the workspace behind the work: connected mail, the calendar, tasks, contacts, and an assistant that can use that context. Each executive keeps a separate workspace. You switch executives without signing out.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Dedicated executive workspaces",
              "Connected email accounts",
              "Calendar management",
              "Tasks and follow-ups",
              "Contacts",
              "Pöü Agent, with approval before it acts",
            ].map((item) => (
              <li key={item} className="rounded-xl border border-[#EAE7F0] bg-white px-4 py-3 text-sm font-medium">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section id="capabilities" className="border-y border-[#EAE7F0] bg-white">
          <div className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">What you can do in Pöü</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {CAPABILITIES.map((item) => (
                <article key={item.title} className="rounded-2xl border border-[#EAE7F0] bg-[#F7F6FA] p-5">
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm font-medium text-[#4E2C9C]">{item.lead}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#777183]">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            More than an assistant. Intelligence connected to your work.
          </h2>
          <p className="mt-4 max-w-2xl text-[#777183]">
            An email can hold a commitment. That commitment can become a task. The task can sit next to a meeting and a contact. Pöü keeps those pieces in one workspace so you can see what needs attention.
          </p>
          <ol className="mt-8 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {["Email", "Understanding", "Task", "Follow-up", "Completion"].map((step, index) => (
              <li key={step} className="flex items-center gap-2">
                <span className="rounded-full border border-[#EAE7F0] bg-white px-3 py-1.5 text-sm font-medium">
                  {step}
                </span>
                {index < 4 ? <span className="hidden text-[#777183] sm:inline" aria-hidden>→</span> : null}
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-[#777183]">
            Pöü Agent can summarize, search what is already in the workspace, and prepare or carry out actions after you approve them. Broader autonomous workflows are the direction, not a claim about what runs on its own today.
          </p>
        </section>

        <section id="how-it-works" className="border-y border-[#EAE7F0] bg-white">
          <div className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Everything you need to stay in control.
            </h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                ["01", "Connect your workspace", "Connect the executive email and calendar through the Google integration already in the app."],
                ["02", "Manage everything in one place", "Work with mail, meetings, contacts, tasks, and follow-ups in that executive's workspace."],
                ["03", "Let intelligence do more of the work", "Use Pöü Agent to understand what is there, prepare the next step, and run the actions you authorize."],
              ].map(([index, title, body]) => (
                <li key={index}>
                  <p className="text-sm font-semibold text-[#6842C2]">{index}</p>
                  <h3 className="mt-2 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#777183]">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="about" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            One operator. Multiple executive workspaces.
          </h2>
          <p className="mt-4 max-w-2xl text-[#777183]">
            Support more than one executive from the same operator account. Switch the active workspace and the mail, calendar, tasks, and contacts follow that executive. You do not sign out to change context.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              "Independent workspace context",
              "Separate email and calendar connections",
              "Tasks that belong to that executive",
              "Contacts kept with the workspace",
            ].map((item) => (
              <li key={item} className="rounded-xl border border-[#EAE7F0] bg-white px-4 py-3 text-sm">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-[#EAE7F0] bg-[#292536] text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-semibold tracking-tight">Bring your executive operations together.</h2>
            <p className="mt-4 max-w-xl text-white/75">
              Spend less time managing disconnected tools and more time moving important work forward. Start with the workspace you already sign in to.
            </p>
            <Link
              href="/login"
              className="mt-8 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-medium text-[#292536] hover:bg-[#EEE8FA]"
            >
              Get started
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#EAE7F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <span className="flex items-center gap-2">
              <PouMark className="h-8 w-8" />
              <span className="text-lg font-semibold tracking-tight text-[#292536]">Pöü</span>
            </span>
            <p className="mt-3 text-sm leading-relaxed text-[#777183]">
              Your executive workspace. With intelligence built in.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#777183]">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-[#292536]">
                {item.label}
              </a>
            ))}
            <Link href="/login" className="hover:text-[#292536]">
              Log in
            </Link>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl px-4 pb-8 text-xs text-[#777183] sm:px-6">
          © {new Date().getFullYear()} Pöü
        </p>
      </footer>
    </div>
  );
}
