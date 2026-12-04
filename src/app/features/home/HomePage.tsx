"use client";

import HeroCarousel from "./HeroCarousel";
import Hero from "./Hero";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import DeferredHomeSection from "./DeferredHomeSection";
import { fetchCurrentUser } from "../auth/api/authApi";

const NewsSection = dynamic(() => import("./news/NewsSection"), {
  ssr: false,
  loading: () => <div className="min-h-[36rem] rounded-3xl bg-sky-50/80" aria-hidden="true" />,
});
const EventsSection = dynamic(() => import("./events/EventsSection"), {
  ssr: false,
  loading: () => <div className="min-h-[36rem] rounded-3xl bg-amber-50/80" aria-hidden="true" />,
});
const HomeHighlightsSection = dynamic(() => import("./HomeHighlightsSection"), {
  ssr: false,
  loading: () => <div className="min-h-[23rem] rounded-4xl bg-slate-50 sm:min-h-[30rem] xl:min-h-[70vh]" aria-hidden="true" />,
});
const YouTubeVideos = dynamic(() => import("./YouTubeVideos"), {
  ssr: false,
  loading: () => <div className="min-h-[600px] bg-slate-50" aria-hidden="true" />,
});

export default function HomePage({ heroImages, galleryImages }: { heroImages: string[]; galleryImages: string[] }) {
  const t = useTranslations();
  const [hideStudentHomeSections, setHideStudentHomeSections] = useState(false);

  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((user) => {
        if (!active) return;
        const role = String(user?.role || user?.Role || "").toUpperCase();
        setHideStudentHomeSections(role === "ADMIN" || role === "TEACHER");
      })
      .catch(() => {
        if (active) setHideStudentHomeSections(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <div className="flex flex-col min-h-screen items-center justify-start bg-white font-sans">
      {/* Full-width hero */}
      <div className="w-full">
        <div className="relative w-full">
          <HeroCarousel images={heroImages} />
          <Hero />
        </div>
      </div>

      {/* Constrained content */}
      {!hideStudentHomeSections && (
        <>
          <main id="home-content" className="w-full px-4 pb-14 pt-6 sm:px-6 lg:px-8">
            <section className="relative mx-auto max-w-6xl overflow-hidden rounded-4xl border border-slate-200/80 bg-white/95 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(251,191,36,0.16),transparent_32%)]" />
              <div className="relative px-5 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.35em] text-sky-700">{t("home_updates_label")}</p>
                    <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">{t("home_updates_title")}</h2>
                  </div>
                  <p className="max-w-xl text-sm leading-6 text-slate-600">
                    {t("home_updates_subtitle")}
                  </p>
                </div>
                <div className="mt-7 grid gap-5 lg:grid-cols-2">
                  <NewsSection />
                  <EventsSection />
                </div>
                {galleryImages.length > 0 && (
                  <div className="mt-8">
                    <DeferredHomeSection placeholderClassName="min-h-[23rem] rounded-4xl bg-slate-50 sm:min-h-[30rem] xl:min-h-[70vh]">
                      <HomeHighlightsSection images={galleryImages} />
                    </DeferredHomeSection>
                  </div>
                )}
              </div>
            </section>
          </main>

          {/* Videos section should span full width */}
          <div className="w-full">
            <DeferredHomeSection placeholderClassName="min-h-[600px] bg-slate-50">
              <YouTubeVideos />
            </DeferredHomeSection>
          </div>
        </>
      )}
    </div>
  );
}
