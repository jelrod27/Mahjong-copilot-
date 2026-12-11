'use client';

import Link from 'next/link';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getLevelById } from '@/content';
import { MahjongTile } from '@/components/MahjongTile';
import { SetBuilder } from '@/components/SetBuilder';
import { getTileById, Tile } from '@/models/Tile';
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

  const { completedLessons, markComplete } = useCompletedLessons();

  const [currentSection, setCurrentSection] = useState<'content' | 'quiz' | 'interactive'>('content');
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [setBuilderCompleted, setSetBuilderCompleted] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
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

  const next = nextForCredit(completedLessons);
  const readingAhead = next && next.lesson.id !== lesson.id && !completedLessons.includes(lesson.id);
  const position = level.lessons.indexOf(lesson);
  const related = level.lessons.filter((_, index) => Math.abs(index - position) === 1);
  const hasQuiz = lesson.quiz && lesson.quiz.length > 0;
  const currentQuiz = lesson.quiz?.[quizIndex];
  const isLastQuiz = quizIndex === (lesson.quiz?.length || 0) - 1;

  const handleComplete = () => {
    if (readingAhead) {
      setCurrentSection('content');
      return;
    }
    markComplete(lesson.id);
    if (hasQuiz) {
      const score = Math.round((correctAnswers / (lesson.quiz?.length || 1)) * 100);
      setCompletionMessage(`You scored ${score}% (${correctAnswers}/${lesson.quiz?.length} correct)`);
    } else {
      setCompletionMessage('Great job! On to the next lesson.');
    }
    setShowCompletionModal(true);
  };

  const handleAnswerSelect = (answer: string) => {
    if (selectedAnswer) return;
    setSelectedAnswer(answer);
    setShowExplanation(true);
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
      setShowExplanation(false);
    }
  };

  const handleStartQuiz = () => {
    setCurrentSection('quiz');
    setQuizIndex(0);
    setSelectedAnswer(null);
    setShowExplanation(false);
    setCorrectAnswers(0);
  };

  const backToLevel = `/learn/${levelId}`;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Completion Modal */}
      {showCompletionModal && (() => {
        // The state update from markComplete may not have flushed yet, so
        // count the just-completed lesson manually to get the "after" total.
        const completedInLevelAfter = level
          ? level.lessons.filter(
              l => completedLessons.includes(l.id) || l.id === lesson.id,
            ).length
          : 0;
        const totalInLevel = level?.lessons.length ?? 0;
        const nextLesson = lesson.nextLessonId
          ? level?.lessons.find(l => l.id === lesson.nextLessonId)
          : undefined;

        const handleNextLesson = () => {
          if (nextLesson) {
            router.push(`/learn/${levelId}/${nextLesson.id}`);
          } else {
            router.push(backToLevel);
          }
        };

        const handleQuickReview = () => {
          setShowCompletionModal(false);
          setCurrentSection('content');
        };

        return (
          <Modal
            open
            onOpenChange={next => { if (!next) setShowCompletionModal(false); }}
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

              {totalInLevel > 0 && (
                <div className="mb-5">
                  <p className="font-display text-[10px] text-info tracking-wider mb-2">
                    PROGRESS
                  </p>
                  <p
                    className="text-sm font-sans text-foreground"
                    data-testid="lesson-progress-gain"
                  >
                    {completedInLevelAfter} of {totalInLevel} lessons in {level?.title}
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
                  {nextLesson ? `Next: ${nextLesson.title}` : 'Back to Level'}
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
            <span className="text-black font-bold text-sm font-sans">{correctAnswers}/{quizIndex + 1}</span>
          </div>
        )}
      </div>

      {/* Content Section */}
      {currentSection === 'content' && (
        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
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

          {/* Tiles display */}
          {lesson.tiles && lesson.tiles.length > 0 && (
            <div className="px-6 py-4 bg-elevated/50">
              <h2 className="font-display text-xs text-info mb-4">TILES IN THIS LESSON</h2>
              <div className="flex flex-wrap justify-center gap-4">
                {lesson.tiles.map((tileId, index) => {
                  const tile = getTileById(tileId);
                  if (!tile) return null;
                  return (
                    <div key={`${tileId}-${index}`} className="text-center">
                      <MahjongTile tile={tile} width={55} height={80} />
                      <p className="mt-1 text-[11px] text-muted-foreground font-sans max-w-[60px]">{tile.nameEnglish}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive button */}
          {lesson.interactiveType === 'set-builder' && (
            <div className="p-6">
              <button
                className="ds-btn-highlight w-full py-4 text-lg"
                onClick={() => setCurrentSection('interactive')}
              >
                Try Set Builder 🧩
              </button>
            </div>
          )}

          {/* Action buttons */}
          <div className="p-6">
            {readingAhead && (
              <p className="mb-4 text-sm">
                Read and practice freely. To earn course credit,{' '}
                <Link href={`/learn/${next.level.id}/${next.lesson.id}`} className="text-info underline">
                  continue with {next.lesson.title}
                </Link>.
              </p>
            )}
            {hasQuiz ? (
              <button
                className="ds-btn-success w-full py-4 text-lg"
                onClick={handleStartQuiz}
              >
                Take Quiz ({lesson.quiz?.length} questions)
              </button>
            ) : !readingAhead && (
              <button
                className="ds-btn-success w-full py-4 text-lg"
                onClick={handleComplete}
              >
                Complete Lesson ✓
              </button>
            )}
          </div>
          <nav aria-label="Related lessons" className="flex flex-wrap justify-between gap-4 border-t border-border px-6 py-4 text-info">
            {related.map(item => (
              <Link key={item.id} href={`${backToLevel}/${item.id}`} className="underline">
                {item === level.lessons[position - 1] ? 'Previous' : 'Next'} · {item.title}
              </Link>
            ))}
            <Link href="/play/game?table=guided" className="underline">Try a guided hand</Link>
          </nav>
        </div>
      )}

      {/* Quiz Section */}
      {currentSection === 'quiz' && currentQuiz && (
        <div className="flex-1 overflow-y-auto p-6">
          {/* Progress */}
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

          {/* Question */}
          <div className="mb-6">
            <h2 className="text-xl font-sans text-foreground leading-7">{currentQuiz.question}</h2>
            {currentQuiz.tileId && (() => {
              const tile = getTileById(currentQuiz.tileId);
              return tile ? (
                <div className="flex justify-center mt-6">
                  <MahjongTile tile={tile} width={80} height={120} />
                </div>
              ) : null;
            })()}
          </div>

          {/* Options */}
          <div className="space-y-2">
            {currentQuiz.options.map((option, index) => {
              const isSelected = selectedAnswer === option;
              const isCorrect = option === currentQuiz.correctAnswer;
              const showResult = showExplanation;

              return (
                <button
                  key={index}
                  className={`w-full flex items-center justify-between p-4 rounded-lg border-2 text-left font-sans text-lg transition-colors
                    ${!showResult && !isSelected ? 'bg-elevated border-border/30 text-foreground' : ''}
                    ${!showResult && isSelected ? 'bg-info/10 border-info text-foreground' : ''}
                    ${showResult && isCorrect ? 'bg-success/10 border-success text-foreground' : ''}
                    ${showResult && isSelected && !isCorrect ? 'bg-accent/10 border-accent text-foreground' : ''}
                    ${showResult && !isCorrect && !isSelected ? 'bg-elevated border-border/20 text-muted-foreground' : ''}
                  `}
                  onClick={() => handleAnswerSelect(option)}
                  disabled={showExplanation}
                >
                  <span className={showResult && isCorrect ? 'text-success' : ''}>
                    {option}
                  </span>
                  {showResult && isCorrect && <span className="text-xl text-success font-bold">✓</span>}
                  {showResult && isSelected && !isCorrect && <span className="text-xl text-accent font-bold">✗</span>}
                </button>
              );
            })}
          </div>

          {/* Explanation */}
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

          {/* Next button */}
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

      {/* Interactive Section */}
      {currentSection === 'interactive' && lesson.interactiveType === 'set-builder' && lesson.interactiveData?.availableTileIds && (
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
            availableTiles={
              lesson.interactiveData.availableTileIds
                .map(id => getTileById(id))
                .filter((tile): tile is Tile => tile !== undefined)
            }
            onValidSet={() => setSetBuilderCompleted(true)}
          />

          {setBuilderCompleted && (
            <div className="ds-card p-4 text-center border-t-2 border-success mx-4 mb-4">
              <p className="text-lg font-sans text-success mb-2">🎉 You&apos;ve built valid sets!</p>
              <button
                className="ds-btn-success px-6 py-3"
                onClick={() => {
                  setCurrentSection('content');
                  handleComplete();
                }}
              >
                {readingAhead ? 'Finish practice' : 'Complete Lesson'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
