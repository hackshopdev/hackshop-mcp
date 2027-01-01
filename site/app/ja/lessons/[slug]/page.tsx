import { LessonPage, lessonMetadata, type LessonProps } from "@/components/lessons/LessonPage";

export async function generateMetadata({ params, searchParams }: LessonProps) {
  return lessonMetadata("ja", (await params).slug, await searchParams);
}

export default function Page(props: LessonProps) {
  return LessonPage({ ...props, locale: "ja" });
}
