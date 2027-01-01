import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { AllLevels } from '@/content';
import LearnClient from '../LearnClient';
import LevelClient from '../[levelId]/LevelClient';
import LessonClient from '../[levelId]/[lessonId]/LessonClient';

let params: { levelId: string; lessonId?: string };
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useParams: () => params,
  useRouter: () => ({ push }),
}));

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
    expect(screen.queryByRole('button', { name: /complete (lesson|and continue)/i })).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('only records credit after explicit completion', async () => {
    params = { levelId: '1', lessonId: '1-1' };
    render(<LessonClient />);
    expect(localStorage.getItem(storageKey)).toBeNull();
    push.mockClear();
    await userEvent.click(screen.getByRole('button', { name: /complete and continue/i }));
    expect(push).toHaveBeenCalledWith('/learn/1/1-2');
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual(['1-1']);
  });
});

describe('set builder lessons', () => {
  function openHandLesson() {
    const lessons = AllLevels.flatMap(level => level.lessons.map(lesson => lesson.id));
    localStorage.setItem(storageKey, JSON.stringify(lessons.slice(0, lessons.indexOf('3-7'))));
    params = { levelId: '3', lessonId: '3-7' };
    render(<LessonClient />);
    return userEvent.setup();
  }

  it.each(['2-6', '3-7'])('lets learners select four separate East Winds in %s', async lessonId => {
    params = { levelId: lessonId[0], lessonId };
    render(<LessonClient />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /try set builder/i }));

    const east = screen.getAllByRole('button', { name: '東' });
    expect(east).toHaveLength(4);
    await user.click(east[0]);
    for (const [index, name] of ['Pair', 'Pung', 'Kong'].entries()) {
      await user.click(east[index + 1]);
      expect(screen.getByText(new RegExp(`Selected \\(${index + 2}/`))).toBeVisible();
      if (lessonId === '2-6') {
        await user.click(screen.getByText('Check Set'));
        expect(screen.getByText(`✓ Valid ${name}!`)).toBeVisible();
      }
    }
  });

  it('prevents skipping the hand exercise from the 3-7 reading page', () => {
    openHandLesson();
    expect(screen.queryByRole('button', { name: /complete (lesson|and continue)/i })).toBeNull();
  });

  it('rejects seven honor pairs when 3-7 asks for four sets and a pair', async () => {
    const user = openHandLesson();
    await user.click(screen.getByRole('button', { name: /try set builder/i }));
    for (const honor of ['東', '南', '西', '北', '中', '發', '白']) {
      const [first, second] = screen.getAllByRole('button', { name: honor });
      await user.click(first);
      await user.click(second);
    }
    await user.click(screen.getByText('Check Hand'));
    expect(screen.queryByText('Complete Lesson')).toBeNull();
  });

  it('requires four sets and a pair in 3-7, even after checking a valid chow', async () => {
    const user = openHandLesson();
    await user.click(screen.getByRole('button', { name: /try set builder/i }));
    for (const rank of ['1', '2', '3']) {
      await user.click(screen.getAllByRole('button', { name: rank })[0]);
    }
    await user.click(screen.getByRole('button', { name: /^Check/ }));
    expect(screen.queryByText('Complete Lesson')).toBeNull();

    for (const wind of ['東', '南', '西']) {
      const copies = screen.getAllByRole('button', { name: wind });
      for (const tile of copies.slice(0, 3)) await user.click(tile);
    }
    const [north, secondNorth] = screen.getAllByRole('button', { name: '北' });
    const [red] = screen.getAllByRole('button', { name: '中' });
    await user.click(north);
    await user.click(red);
    expect(screen.getByText('Selected (14/14)')).toBeVisible();
    await user.click(screen.getByText('Check Hand'));
    expect(screen.queryByText('Complete Lesson')).toBeNull();

    await user.click(red);
    await user.click(secondNorth);
    await user.click(screen.getByText('Check Hand'));
    expect(screen.getByText('Complete Lesson')).toBeVisible();

    await user.click(north);
    expect(screen.queryByText('Complete Lesson')).toBeNull();
    await user.click(north);
    await user.click(screen.getByText('Check Hand'));
    await user.click(screen.getByRole('button', { name: 'Complete Lesson' }));
    expect(screen.getByText('Lesson Complete!')).toBeVisible();
  });
});

describe('course credit', () => {
  it('keeps an eligible completion open through failed reads and saves on retry', async () => {
    const completed = AllLevels[0].lessons.map(lesson => lesson.id);
    localStorage.setItem(storageKey, JSON.stringify(completed));
    params = { levelId: '2', lessonId: '2-1' };
    const user = userEvent.setup();
    render(<LessonClient />);
    const read = vi.spyOn(localStorage, 'getItem');
    const write = vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
      read.mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
      throw new DOMException('Full', 'QuotaExceededError');
    });
    try {
      await user.click(screen.getByRole('button', { name: /complete and continue/i }));
      await user.click(screen.getByRole('button', { name: /retry save/i }));
      expect(screen.getByRole('alert')).toHaveTextContent(/couldn.t save/i);
      expect(write).toHaveBeenCalledTimes(1);
    } finally {
      read.mockRestore();
      write.mockRestore();
    }

    await user.click(screen.getByRole('button', { name: /retry save/i }));
    expect(screen.getByTestId('lesson-progress-gain')).toHaveTextContent(/^1 of /);
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([...completed, '2-1']);
  });

  it('rechecks prerequisites on retry if progress was cleared during a failed save', async () => {
    const completed = AllLevels[0].lessons.map(lesson => lesson.id);
    localStorage.setItem(storageKey, JSON.stringify(completed));
    params = { levelId: '2', lessonId: '2-1' };
    const user = userEvent.setup();
    render(<LessonClient />);
    const write = vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    try {
      await user.click(screen.getByRole('button', { name: /complete and continue/i }));
    } finally {
      write.mockRestore();
    }
    localStorage.clear();
    await user.click(screen.getByRole('button', { name: /retry save/i }));
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(screen.getByRole('link', { name: /continue.*Welcome to Mahjong/i })).toBeVisible();
  });

  it('lets a learner recheck unreadable prerequisites without reloading', async () => {
    const completed = AllLevels[0].lessons.map(lesson => lesson.id);
    localStorage.setItem(storageKey, JSON.stringify(completed));
    params = { levelId: '2', lessonId: '2-1' };
    const read = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    try {
      render(<LessonClient />);
      expect(screen.getByRole('status')).toHaveTextContent(/couldn.t read/i);
      expect(screen.queryByRole('button', { name: /complete (lesson|and continue)/i })).toBeNull();
    } finally {
      read.mockRestore();
    }

    await userEvent.click(screen.getByRole('button', { name: /retry loading progress/i }));
    expect(screen.getByRole('button', { name: /complete and continue/i })).toBeVisible();
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual(completed);
  });

  it('does not overwrite prior credit if the browser blocks reading progress', async () => {
    const prior = JSON.stringify(['1-1', '1-2']);
    localStorage.setItem(storageKey, prior);
    params = { levelId: '1', lessonId: '1-1' };
    const read = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    try {
      render(<LessonClient />);
      await userEvent.click(screen.getByRole('button', { name: /complete and continue/i }));
      expect(screen.getByRole('alert')).toHaveTextContent(/couldn.t save/i);
    } finally {
      read.mockRestore();
    }
    expect(localStorage.getItem(storageKey)).toBe(prior);
  });

  it('shows unsaved completion and lets the learner retry without losing previous credit', async () => {
    const completed = AllLevels[0].lessons.map(lesson => lesson.id);
    localStorage.setItem(storageKey, JSON.stringify(completed));
    params = { levelId: '2', lessonId: '2-1' };
    const user = userEvent.setup();
    const { unmount } = render(<LessonClient />);
    push.mockClear();
    const write = vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    try {
      await user.click(screen.getByRole('button', { name: /complete and continue/i }));
    } finally {
      write.mockRestore();
    }

    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /lesson complete/i })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn.t save/i);
    expect(screen.queryByTestId('lesson-progress-gain')).toBeNull();
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual(completed);

    await user.click(screen.getByRole('button', { name: /retry save/i }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('lesson-progress-gain')).toHaveTextContent(/^1 of /);
    unmount();
    render(<LevelClient />);
    expect(screen.getByText(/^1\/\d+ lessons$/)).toBeVisible();
  });

  it('updates lesson eligibility when another tab completes or clears prerequisites', () => {
    params = { levelId: '2', lessonId: '2-1' };
    render(<LessonClient />);
    const completion = () => screen.queryByRole('button', { name: /complete (lesson|and continue)/i });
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
    await userEvent.click(screen.getByRole('button', { name: /complete (lesson|and continue)/i }));
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([...completed, '2-1']);
  });
});
