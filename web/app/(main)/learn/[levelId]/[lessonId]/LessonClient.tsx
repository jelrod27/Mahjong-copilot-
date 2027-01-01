'use client';

import Link from 'next/link';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getLevelById } from '@/content';
import RetroTile from '@/components/game/RetroTile';
import TileExamples from '@/components/TileExamples';
import { SetBuilder } from '@/components/SetBuilder';
import { getAllTiles, getTileById, TileType } from '@/models/Tile';
import useCompletedLessons from '@/hooks/useCompletedLessons';
import { nextForCredit } from '../../courseProgress';
import { Meter } from '@/components/ui/meter';
import { Modal } from '@/components/ui/modal';


export default function LessonPage() {
  const params = useParams();
  const router = useRouter();
  const levelId = Number(params.levelId);
  const lessonId = params.lessonId as string;

  const level = getLevelById(levelId);
  const lesson = level?.lessons.find(l => l.id === lessonId);

  const { completedLessons, markComplete, progressUnavailable, refreshProgress } = useCompletedLessons();

  const [currentSection, setCurrentSection] = useState<'content' | 'quiz' | 'interactive'>('content');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const showExplanation = selectedAnswer !== null;
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [completion, setCompletion] = useState<'saved' | 'unsaved' | null>(null);
  const [completionMessage, setCompletionMessage] = useState('');

  if (!level || !lesson) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="ds-card mx-auto max-w-sm p-6 text-center">
          <p className="font-display text-sm text-foreground">This page of the rulebook is missing</p>
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            The lesson you followed does not exist (or moved floors).
          </p>
          <Link href="/learn" className="ds-btn-accent mt-4 inline-block min-h-[40px] px-4 font-display text-xs leading-[40px]">
            Back to lessons
          </Link>
        </div>
      </div>
    );
  }

  const completed = completedLessons.includes(lesson.id);
  const next = nextForCredit(completedLessons);
  const readingAhead = next && next.lesson.id !== lesson.id && !completed;
  const position = level.lessons.indexOf(lesson);
  const previous = level.lessons[position - 1];
  const following = level.lessons[position + 1];
  const backToLevel = `/learn/${levelId}`;
  const hasQuiz = lesson.quiz && lesson.quiz.length > 0;
  const buildHand = lesson.interactiveType === 'hand-builder';
  const hasBuilder = buildHand || lesson.interactiveType === 'set-builder';
  const currentQuiz = lesson.quiz?.[quizIndex];
  const isLastQuiz = quizIndex === (lesson.quiz?.length || 0) - 1;

  const saveCompletion = (advance = false) => {
    const result = markComplete(lesson.id, ids => nextForCredit(ids)?.lesson.id === lesson.id);
    if (result === 'ineligible') {
      setCompletion(null);
      setCurrentSection('content');
      return;
    }
    // Only advance on the initial reading action. A retry keeps the dialog
    // open so the learner can see that their progress was saved.
    if (result === 'saved' && advance && following) {
      router.push(`${backToLevel}/${following.id}`);
      return;
    }
    setCompletion(result);
  };

  const handleComplete = () => {
    if (readingAhead) {
      setCurrentSection('content');
      return;
    }
    saveCompletion(currentSection === 'content');
    if (hasQuiz) {
      const score = Math.round((correctAnswers / (lesson.quiz?.length || 1)) * 100);
      setCompletionMessage(`You scored ${score}% (${correctAnswers}/${lesson.quiz?.length} correct)`);
    } else {
      setCompletionMessage('Great job! On to the next lesson.');
    }
  };

  const handleAnswerSelect = (answer: string) => {
    if (showExplanation) return;
    setSelectedAnswer(answer);
    if (answer === currentQuiz?.correctAnswer) {
      setCorrectAnswers(prev => prev + 1);
    }
  };

  const handleNextQuiz = () => {
    if (isLastQuiz) {
      handleComplete();
    } else {
      setQuizIndex(prev => prev + 1);
      setSelectedAnswer(null);
    }
  };

  const handleStartQuiz = () => {
    setCurrentSection('quiz');
    setQuizIndex(0);
    setSelectedAnswer(null);
    setCorrectAnswers(0);
  };

  const examples = lesson.tiles?.map(getTileById).filter(tile => tile !== undefined);
  const tileExamples = examples && examples.length > 0 && (
    <section className="px-2 py-4 sm:px-6">
      <h2 className="mb-4 font-display text-sm text-info">Tiles in this lesson</h2>
      <TileExamples tiles={examples} />
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {completion && (() => {
        // The state update from markComplete may not have flushed yet, so
        // count the just-completed lesson manually to get the "after" total.
        const completedInLevelAfter = level.lessons.filter(
          l => completedLessons.includes(l.id) || l.id === lesson.id,
        ).length;
        const totalInLevel = level.lessons.length;
        const nextLesson = lesson.nextLessonId
          ? level.lessons.find(l => l.id === lesson.nextLessonId)
          : undefined;

        const handleNextLesson = () =>
          router.push(nextLesson ? `${backToLevel}/${nextLesson.id}` : backToLevel);

        const handleQuickReview = () => {
          setCompletion(null);
          setCurrentSection('content');
        };

        return (
          <Modal
            open
            onOpenChange={next => { if (!next) setCompletion(null); }}
            ariaLabelledBy="lesson-complete-title"
            ariaDescribedBy="lesson-complete-summary"
            className="items-center"
            data-testid="lesson-completion-modal"
          >
            <div className="ds-card p-6 max-w-sm w-full max-h-[90vh] overflow-y-auto border-2 border-highlight rounded-xl animate-slide-up">
              <div className="text-center mb-4">
                <p className="text-4xl mb-2">{hasQuiz ? '🎉' : '✓'}</p>
                <h2 id="lesson-complete-title" className="font-display text-sm text-highlight ds-text-glow mb-1">Lesson Complete!</h2>
                <p id="lesson-complete-summary" className="text-muted-foreground font-sans text-sm">{completionMessage}</p>
              </div>

              {lesson.keyTakeaways && lesson.keyTakeaways.length > 0 && (
                <div className="mb-4">
                  <p className="font-display text-[10px] text-info tracking-wider mb-2">
                    YOU LEARNED
                  </p>
                  <ul className="space-y-1.5" data-testid="lesson-takeaways">
                    {lesson.keyTakeaways.map((takeaway, i) => (
                      <li
                        key={i}
                        className="flex gap-2 text-sm font-sans text-foreground leading-snug"
                      >
                        <span className="text-highlight shrink-0" aria-hidden>
                          •
                        </span>
                        <span>{takeaway}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {completion === 'unsaved' ? (
                <div className="mb-5">
                  <p role="alert" className="text-sm text-foreground">
                    We couldn’t save your progress in this browser. You can keep reading or try again.
                  </p>
                  <button className="ds-btn w-full mt-2 py-2.5 text-sm" onClick={() => saveCompletion()}>
                    Retry save
                  </button>
                </div>
              ) : (
                <div className="mb-5">
                  <p className="font-display text-[10px] text-info tracking-wider mb-2">
                    PROGRESS
                  </p>
                  <p
                    className="text-sm font-sans text-foreground"
                    data-testid="lesson-progress-gain"
                  >
                    {completedInLevelAfter} of {totalInLevel} lessons in {level.title}
                  </p>
                  <Meter
                    className="mt-1.5"
                    value={completedInLevelAfter}
                    max={totalInLevel}
                    tone="highlight"
                    label="Level progress"
                  />
                </div>
              )}

              <div className="space-y-2">
                <button
                  className="ds-btn-success w-full py-3 text-base font-sans"
                  onClick={handleNextLesson}
                  data-testid="next-lesson-button"
                  autoFocus
                >
                  {nextLesson
                    ? `${completion === 'unsaved' ? 'Read ahead without credit' : 'Next'} · ${nextLesson.title}`
                    : 'Back to Level'}
                </button>
                <button
                  className="ds-btn w-full py-2.5 bg-elevated text-sm font-sans"
                  onClick={handleQuickReview}
                  data-testid="quick-review-button"
                >
                  Quick Review
                </button>
                <Link href="/play/game?table=guided" className="block py-3 text-center text-sm text-info underline">
                  Try a guided hand
                </Link>
                <button
                  className="w-full py-2 text-xs font-display text-muted-foreground hover:text-info transition-colors"
                  onClick={() => router.push(backToLevel)}
                >
                  Back to {level?.title ?? 'Level'}
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}

      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 px-4 pt-4 text-sm text-info">
        <Link href="/">Home</Link> / <Link href="/learn">Learn</Link> /
        <Link href={backToLevel}>{level.title}</Link>
      </nav>
      <div className="flex items-center gap-3 p-4 border-b border-border/20 bg-elevated">
        {currentSection !== 'content' && (
          <button onClick={() => setCurrentSection('content')} className="text-info">
            ‹ Back
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold">{lesson.title}</h1>
          <p className="text-sm text-muted-foreground">{lesson.subtitle}</p>
        </div>
        {currentSection === 'quiz' && (
          <div className="bg-success px-3 py-1.5 rounded-full">
            <span className="text-black font-bold text-sm font-sans">{correctAnswers} correct</span>
          </div>
        )}
      </div>

      {currentSection === 'content' && (
        <div className="flex-1 overflow-y-auto">
          {levelId === 1 && tileExamples}
          <div className="max-w-[75ch] px-3 py-6 sm:px-6">
            {lesson.content.map((paragraph, index) => (
              <p
                key={index}
                // One margin class, not two: `mb-4 mb-1` left the outcome to
                // stylesheet order, so the tighter spacing for blank lines
                // silently never applied.
                className={`text-lg leading-8 text-foreground font-sans
                  ${paragraph === '' ? 'mb-1' : 'mb-4'}
                  ${paragraph.startsWith('•') ? 'pl-4' : ''}
                  ${paragraph.startsWith('⚠️') ? 'bg-surface/50 border-l-2 border-highlight p-3 rounded-lg' : ''}
                  ${paragraph.startsWith('🎉') ? 'text-xl text-highlight' : ''}
                `}
              >
                {paragraph}
              </p>
            ))}
          </div>

          {levelId !== 1 && tileExamples}

          {hasBuilder && (
            <div className="p-6">
              <button
                className="ds-btn-highlight w-full py-4 text-lg"
                onClick={() => setCurrentSection('interactive')}
              >
                Try Set Builder 🧩
              </button>
            </div>
          )}

          <div className="px-3 pb-4 sm:px-6">
            {readingAhead && (progressUnavailable ? (
              <div className="mb-4 text-sm">
                <p role="status">We couldn’t read your progress. You can keep reading or try again.</p>
                <button className="ds-btn mt-2" onClick={refreshProgress}>Retry loading progress</button>
              </div>
            ) : (
              <p className="mb-4 text-sm">
                Read and practice freely. To earn course credit,{' '}
                <Link href={`/learn/${next.level.id}/${next.lesson.id}`} className="text-info underline">
                  continue with {next.lesson.title}
                </Link>.
              </p>
            ))}
            {hasQuiz ? (
              <button className="ds-btn-success w-full py-4 text-lg" onClick={handleStartQuiz}>
                Take Quiz ({lesson.quiz?.length} questions)
              </button>
            ) : !readingAhead && !buildHand && (
              completed && following ? (
                <Link className="ds-btn-success block py-4 text-center" href={`${backToLevel}/${following.id}`}>
                  Continue to {following.title}
                </Link>
              ) : (
                <button className="ds-btn-success w-full py-4 text-lg" onClick={handleComplete}>
                  {following ? 'Complete and continue' : 'Complete Lesson'}
                </button>
              )
            )}
          </div>
          <nav aria-label="Related lessons" className="flex flex-wrap items-center justify-between gap-x-4 border-t border-border px-3 py-2 text-sm text-info sm:px-6">
            {following && (!completed || hasQuiz || buildHand) && (
              <Link href={`${backToLevel}/${following.id}`} className="py-3 underline">
                {completed ? 'Next' : 'Read ahead without credit'} · {following.title}
              </Link>
            )}
            {previous && (
              <Link href={`${backToLevel}/${previous.id}`} className="py-3 underline">
                Previous · {previous.title}
              </Link>
            )}
            <Link href="/play/game?table=guided" className="py-3 underline">Try a guided hand</Link>
          </nav>
        </div>
      )}

      {currentSection === 'quiz' && currentQuiz && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-6">
            <p className="text-sm text-muted-foreground font-sans mb-2">
              Question {quizIndex + 1} of {lesson.quiz?.length}
            </p>
            <Meter
              value={quizIndex + 1}
              max={lesson.quiz?.length || 1}
              tone="info"
              label="Quiz progress"
            />
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-sans text-foreground leading-7">{currentQuiz.question}</h2>
            {currentQuiz.tileId && (() => {
              const tile = getTileById(currentQuiz.tileId);
              return tile ? (
                <div className="flex justify-center mt-6 [--tile-base-w:5rem]">
                  <RetroTile tile={tile} />
                </div>
              ) : null;
            })()}
          </div>

          <div className="space-y-2">
            {currentQuiz.options.map((option, index) => {
              const isSelected = selectedAnswer === option;
              const isCorrect = option === currentQuiz.correctAnswer;

              return (
                <button
                  key={index}
                  className={`w-full flex items-center justify-between p-4 rounded-lg border-2 text-left font-sans text-lg transition-colors
                    ${!showExplanation ? 'bg-elevated border-border/30 text-foreground' : ''}
                    ${showExplanation && isCorrect ? 'bg-success/10 border-success text-foreground' : ''}
                    ${showExplanation && isSelected && !isCorrect ? 'bg-accent/10 border-accent text-foreground' : ''}
                    ${showExplanation && !isCorrect && !isSelected ? 'bg-elevated border-border/20 text-muted-foreground' : ''}
                  `}
                  onClick={() => handleAnswerSelect(option)}
                  disabled={showExplanation}
                >
                  <span className={showExplanation && isCorrect ? 'text-success' : ''}>
                    {option}
                  </span>
                  {showExplanation && isCorrect && <span className="text-xl text-success font-bold">✓</span>}
                  {showExplanation && isSelected && !isCorrect && <span className="text-xl text-accent font-bold">✗</span>}
                </button>
              );
            })}
          </div>

          {showExplanation && (
            <div className={`mt-6 ds-card p-4 border-l-4 ${
              selectedAnswer === currentQuiz.correctAnswer
                ? 'border-success'
                : 'border-accent'
            }`}>
              <p className="font-sans text-lg font-bold mb-1 text-foreground">
                {selectedAnswer === currentQuiz.correctAnswer ? '✓ Correct!' : '✗ Not quite'}
              </p>
              <p className="font-sans text-base text-foreground/80 leading-relaxed">{currentQuiz.explanation}</p>
            </div>
          )}

          {showExplanation && (
            <button
              className="ds-btn-success w-full mt-6 py-4 text-lg"
              onClick={handleNextQuiz}
            >
              {isLastQuiz ? (readingAhead ? 'Finish practice' : 'Complete Lesson') : 'Next Question →'}
            </button>
          )}
        </div>
      )}

      {currentSection === 'interactive' && hasBuilder && (
        <div className="flex-1 flex flex-col">
          <div className="flex items-center p-4 border-b border-border/20 bg-elevated">
            <button
              onClick={() => setCurrentSection('content')}
              className="mr-4 text-lg text-info font-sans"
            >
              ‹ Back to Lesson
            </button>
            <h2 className="flex-1 font-display text-xs text-highlight text-center mr-16">
              SET BUILDER PRACTICE
            </h2>
          </div>

          <SetBuilder
            availableTiles={getAllTiles().filter(tile => tile.type !== TileType.BONUS)}
            targetSetType={buildHand ? 'hand' : undefined}
          >
            <button
              className="ds-btn-success mx-4 mb-4 px-6 py-3"
              onClick={() => {
                setCurrentSection('content');
                handleComplete();
              }}
            >
              {readingAhead ? 'Finish practice' : 'Complete Lesson'}
            </button>
          </SetBuilder>
        </div>
      )}
    </div>
  );
}
