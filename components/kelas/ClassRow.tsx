import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { Course } from '@/lib/courses';
import { showStudents } from '@/lib/course-stats';

/**
 * One class in a list: photo, name, price, and a worded "Lihat kelas".
 * The whole plate is one big link, so there is no small target to miss.
 */
export function ClassRow({
  course,
  href = `/kursus/${course.slug}`,
  priority = false,
}: {
  course: Pick<Course, 'slug' | 'title' | 'price' | 'imageUrl' | 'students'>;
  href?: string;
  priority?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className="plate group flex flex-wrap items-stretch gap-4 p-3 no-underline hover:bg-band sm:p-4"
      >
        <span className="relative block min-h-24 w-28 shrink-0 overflow-hidden rounded-[10px] border-2 border-ink bg-band sm:w-40">
          <Image
            src={course.imageUrl}
            alt=""
            fill
            priority={priority}
            sizes="(max-width: 640px) 112px, 160px"
            className="object-cover"
          />
        </span>
        <span className="flex min-w-[min(9rem,100%)] flex-1 flex-col justify-center gap-1.5 py-1">
          <span className="text-xl font-extrabold leading-snug">{course.title}</span>
          <span className="figures text-lg font-bold">{course.price}</span>
          {showStudents(course.students) && (
            <span className="text-base text-ink-soft">{course.students.toLocaleString('id-ID')} murid</span>
          )}
          <span className="mt-1 inline-flex items-center gap-1 text-lg font-bold underline decoration-2 underline-offset-[0.2em]">
            Lihat kelas
            <ChevronRight className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
          </span>
        </span>
      </Link>
    </li>
  );
}
