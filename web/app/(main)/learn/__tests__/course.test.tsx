import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { AllLevels } from '@/content';
import LearnClient from '../LearnClient';
import LevelClient from '../[levelId]/LevelClient';
import LessonClient from '../[levelId]/[lessonId]/LessonClient';

let params: { levelId: string; lessonId?: string };
vi.mock('next/navigation', () => ({
  useParams: () => params,
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);
const storageKey = '@mahjong_completed_lessons';

describe('public course navigation', () => {
  it('links every level and every lesson in the initial HTML with no saved progress', () => {
    const course = renderToStaticMarkup(<LearnClient />);
    for (const level of AllLevels) {
      const path = `/learn/${level.id}`;
      expect(course).toContain(`href="${path}"`);
      params = { levelId: String(level.id) };
      const html = renderToStaticMarkup(<LevelClient />);
      for (const lesson of level.lessons) {
        expect(html).toContain(`href="${path}/${lesson.id}"`);
      }
    }
  });

  it('lets visitors read ahead without taking credit for skipped lessons', () => {
    params = { levelId: '2', lessonId: '2-1' };
    render(<LessonClient />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/sets/i);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).querySelector('a[href="/learn/2"]')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Related lessons' }).querySelector('a[href="/learn/2/2-2"]')).toBeTruthy();
    expect(screen.getByRole('link', { name: /continue.*Welcome to Mahjong/i })).toHaveAttribute('href', '/learn/1/1-1');
    expect(screen.queryByRole('button', { name: /complete lesson/i })).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('only records credit after explicit completion', async () => {
    params = { levelId: '1', lessonId: '1-1' };
    render(<LessonClient />);
    expect(localStorage.getItem(storageKey)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /complete lesson/i }));
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual(['1-1']);
  });
});

describe('course credit', () => {
  it('updates lesson eligibility when another tab completes or clears prerequisites', () => {
    params = { levelId: '2', lessonId: '2-1' };
    render(<LessonClient />);
    const completion = () => screen.queryByRole('button', { name: /complete lesson/i });
    expect(completion()).toBeNull();
    const value = JSON.stringify(AllLevels[0].lessons.map(lesson => lesson.id));
    localStorage.setItem(storageKey, value);
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: storageKey, newValue: value })); });
    expect(completion()).toBeVisible();
    localStorage.clear();
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); });
    expect(completion()).toBeNull();
  });

  it('permits practice quizzes without writing progress from a direct link', async () => {
    params = { levelId: '2', lessonId: '2-2' };
    render(<LessonClient />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /take quiz/i }));
    const quiz = AllLevels[1].lessons[1].quiz!;
    for (const [i, question] of quiz.entries()) {
      await user.click(screen.getByRole('button', { name: question.correctAnswer }));
      await user.click(screen.getByRole('button', { name: i === quiz.length - 1 ? /finish practice/i : /next question/i }));
    }
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(screen.queryByTestId('lesson-completion-modal')).toBeNull();
  });

  it('allows credit in the next level after all prior lessons are complete', async () => {
    const completed = AllLevels[0].lessons.map(lesson => lesson.id);
    localStorage.setItem(storageKey, JSON.stringify(completed));
    params = { levelId: '2', lessonId: '2-1' };
    render(<LessonClient />);
    await userEvent.click(screen.getByRole('button', { name: /complete lesson/i }));
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([...completed, '2-1']);
  });
});
