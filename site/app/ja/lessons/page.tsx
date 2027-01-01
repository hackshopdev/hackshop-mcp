import { LessonIndex, lessonMetadata } from "@/components/lessons/LessonPage";

export const metadata = lessonMetadata("ja");

export default function Page() {
  return <LessonIndex locale="ja" />;
}
