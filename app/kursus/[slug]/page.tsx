import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getAllCourses, getCourseBySlug } from '@/lib/courses';
import { SITE_URL } from '@/lib/links';
import { courseJsonLd, courseSeoDescription, courseSeoTitle } from '@/lib/courseSeo';
import JsonLd from '@/components/seo/JsonLd';
import { otherClasses } from '@/lib/members/classes';
import { ClassPage } from '@/components/kelas/ClassPage';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);

  if (!course) {
    return { title: 'Kelas Tidak Ditemukan | Cece Lina Chang' };
  }

  const title = courseSeoTitle(course);
  const description = courseSeoDescription(course);

  return {
    title,
    description,
    alternates: {
      canonical: `/kursus/${course.slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/kursus/${course.slug}`,
      siteName: 'Cece Lina Chang',
      images: [{ url: course.imageUrl, width: 1200, height: 630, alt: course.title }],
      locale: 'id_ID',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [course.imageUrl],
    },
  };
}

// One page per class. The old /lp/[slug] landing pages redirect here
// (middleware.ts), keeping their ad tags in the query string.
export default async function KursusDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);

  if (!course) {
    notFound();
  }

  const structuredData = courseJsonLd(course);
  const others = otherClasses(await getAllCourses(), [course.slug], course.slug).slice(0, 3);

  return (
    <>
      {structuredData && <JsonLd data={structuredData} />}
      <ClassPage course={course} others={others} />
    </>
  );
}
