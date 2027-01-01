import { LessonIndex, lessonMetadata } from "@/components/lessons/LessonPage";

export const metadata = lessonMetadata("en");

export default function Page() {
  return <LessonIndex locale="en" />;
}
