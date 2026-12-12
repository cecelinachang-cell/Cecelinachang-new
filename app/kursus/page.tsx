import type { Metadata } from "next";
import { pageSocialMetadata } from "@/lib/seo";
import Faq from "@/components/Faq";
import { getAllCourses, type Course } from "@/lib/courses";
import { ClassBundles } from "@/components/ClassBundles";
import { saleClassBundles } from "@/lib/bundles";
import { ClassRow } from "@/components/kelas/ClassRow";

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

const h2 = "text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em] sm:text-[2rem]";

/**
 * Every class in one plain list, savoury first, then cakes. Two groups with
 * a heading each instead of filters or tabs: nothing to work out.
 */
export default async function KursusPage() {
  let courses: Course[] = [];
  try {
    courses = await getAllCourses();
  } catch (error) {
    console.error("Error fetching courses:", error);
  }

  const savoury = courses.filter((c) => !isSweet(c));
  const sweet = courses.filter(isSweet);

  return (
    <div className="pb-4">
      <section className="border-b-[3px] border-ink bg-band px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] sm:text-[2.875rem]">Kelas online Cece</h1>
          <p className="mt-3 max-w-[40ch] text-xl leading-relaxed">
            Video yang ditonton di HP, boleh diulang kapan saja. Sekali bayar, akses seumur hidup.
          </p>
        </div>
      </section>

      {courses.length === 0 ? (
        <section className="px-4 pt-10 sm:px-6">
          <div className="plate mx-auto max-w-2xl p-5">
            <h2 className="text-2xl font-extrabold">Daftar kelas belum bisa dimuat</h2>
            <p className="mt-2 text-lg">Coba muat ulang halaman ini sebentar lagi, atau tanya Cece di WhatsApp.</p>
          </div>
        </section>
      ) : (
        <>
          {savoury.length > 0 && (
            <section className="px-4 pt-10 sm:px-6">
              <div className="mx-auto max-w-2xl">
                <h2 className={h2}>Masakan</h2>
                <ul className="mt-5 space-y-4">
                  {savoury.map((course, i) => (
                    <ClassRow key={course.slug} course={course} priority={i < 3} />
                  ))}
                </ul>
              </div>
            </section>
          )}
          {sweet.length > 0 && (
            <section className="px-4 pt-12 sm:px-6">
              <div className="mx-auto max-w-2xl">
                <h2 className={h2}>Kue</h2>
                <ul className="mt-5 space-y-4">
                  {sweet.map((course) => (
                    <ClassRow key={course.slug} course={course} />
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}

      {/* Class bundles (lib/bundles.ts); nothing renders while they are off sale. */}
      <ClassBundles bundles={saleClassBundles(courses)} />

      <Faq categories={["course", "refund"]} />
    </div>
  );
}
