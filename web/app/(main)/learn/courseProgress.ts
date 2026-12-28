import { AllLevels } from '@/content';

// Every lesson is public. Only the first unfinished lesson earns new course
// credit, including when someone follows a direct link into a later level.
export function nextForCredit(completed: string[]) {
  for (const level of AllLevels) {
    const lesson = level.lessons.find(item => !completed.includes(item.id));
    if (lesson) return { level, lesson };
  }
}
