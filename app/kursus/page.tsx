import { BookOpen } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { pageSocialMetadata } from "@/lib/seo";
import CourseCard from "@/components/CourseCard";
import CourseCardCompact from "@/components/CourseCardCompact";
import { Marginalia } from "@/components/Marginalia";
import Faq from "@/components/Faq";
import { getAllCourses, type Course } from "@/lib/courses";
import { ClassBundles } from "@/components/ClassBundles";
import { saleClassBundles } from "@/lib/bundles";

export const revalidate = 60; // Cache the page for 60 seconds

const TITLE = "Kursus Masak & Baking Online | Cece Lina Chang";
const DESCRIPTION =
  "Kelas masak dan baking online dari Cece Lina Chang: bakso sapi, fu kian, otak-otak, lapis legit, ogura. Akses seumur hidup, konsultasi langsung.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/kursus",
  },
  ...pageSocialMetadata(TITLE, DESCRIPTION, "/kursus"),
};

const SWEET_KEYWORDS = ["legit", "ogura", "sponge", "cake", "manis"];

function isSweet(course: Course): boolean {
  const title = course.title.toLowerCase();
  return SWEET_KEYWORDS.some((kw) => title.includes(kw));
}

export default async function KursusPage() {
  let finalCourses: Course[] = [];

  try {
    finalCourses = await getAllCourses();

    finalCourses.sort((a: any, b: any) => {
      const indexA = a.orderIndex ?? a.orderindex ?? a.order_index ?? 0;
      const indexB = b.orderIndex ?? b.orderindex ?? b.order_index ?? 0;

      if (indexA !== indexB) {
        return indexA - indexB;
      }

      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
  } catch (err: any) {
    console.error("Network or unexpected error fetching courses:", err);
    const { courses: fallbackCourses } = await import("@/app/data/courses");
    finalCourses = fallbackCourses as unknown as Course[];
  }

  const heroCourse = finalCourses.find((c) => c.isSignature) || finalCourses[0];
  const restCourses = finalCourses.filter((c) => c.id !== heroCourse?.id);
  const savoryCourses = restCourses.filter((c) => !isSweet(c));
  const sweetCourses = restCourses.filter((c) => isSweet(c));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="text-center mb-10 sm:mb-16">
        <div className="inline-flex items-center space-x-2 bg-butter/40 text-rust-ink px-4 py-2 rounded-full text-sm font-medium mb-4 sm:mb-6">
          <BookOpen className="w-5 h-5" /> Belajar Bersama Cece Lina
        </div>
        <h1 className="text-fluid-h1 font-serif font-bold text-rust-ink mb-3 sm:mb-4">
          Kursus Masak & Baking Online
        </h1>
        <Marginalia rotate={-2} className="block mb-3 sm:mb-4">
          kenapa aku bikin kelas ini? biar kamu nggak perlu gagal berkali-kali kayak aku dulu.
        </Marginalia>
        <p className="text-base sm:text-lg text-charcoal-brown/70 max-w-2xl mx-auto">
          Belajar langsung dari ahlinya melalui video tutorial yang jelas,
          detail, dan mudah diikuti. Akses seumur hidup dan konsultasi langsung
          dengan cece lina chang.
        </p>
        <p className="text-sm text-charcoal-brown/70 max-w-2xl mx-auto mt-4">
          Tinggal di Tangerang?{" "}
          <Link href="/kelas-masak-tangerang" className="text-terracotta font-medium hover:text-rust-ink">
            Kelas masak, online atau praktik di toko.
          </Link>
        </p>
      </div>

      {/* Class bundles (lib/bundles.ts); nothing renders while they are off sale. */}
      <ClassBundles bundles={saleClassBundles(finalCourses)} contained={false} />

      {finalCourses.length > 0 ? (
        <>
          {heroCourse && (
            <div className="mb-10 sm:mb-20">
              <CourseCard course={heroCourse} />
            </div>
          )}

          {savoryCourses.length > 0 && (
            <div className="mb-10 sm:mb-16">
              <Marginalia rotate={-2} className="text-2xl sm:text-3xl block mb-4 sm:mb-6">
                Kelas Gurih
              </Marginalia>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {savoryCourses.map((course) => (
                  <CourseCardCompact key={course.id} course={course} />
                ))}
              </div>
            </div>
          )}

          {sweetCourses.length > 0 && (
            <div className="mb-10 sm:mb-16">
              <Marginalia rotate={2} className="text-2xl sm:text-3xl block mb-4 sm:mb-6">
                Kelas Manis
              </Marginalia>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {sweetCourses.map((course) => (
                  <CourseCardCompact key={course.id} course={course} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-24 bg-butter/10 rounded-3xl border border-butter/30">
          <div className="w-24 h-24 bg-stone-200 rounded-full flex items-center justify-center mx-auto mb-6">
            <BookOpen className="w-10 h-10 text-stone-400" />
          </div>
          <h2 className="text-2xl font-bold text-charcoal-brown mb-2">
            Belum Ada Kursus
          </h2>
          <p className="text-charcoal-brown/60 max-w-md mx-auto">
            Kursus online sedang dalam proses pembuatan. Silakan kembali lagi
            nanti untuk melihat kelas terbaru.
          </p>
        </div>
      )}

      <Faq categories={["course", "refund"]} title="Pertanyaan Sering Diajukan" />
    </div>
  );
}
