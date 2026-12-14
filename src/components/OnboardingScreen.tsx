import React, { useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Scale, Search, Sparkles, Volume2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export const ONBOARDING_SEEN_KEY = 'qanouni_onboarding_seen_v1';

export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(): void {
  try {
    localStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
  } catch {
    // ignore storage errors
  }
}

interface OnboardingScreenProps {
  onComplete: () => void;
  onHaptic?: (kind?: 'tap' | 'success' | 'error') => void;
}

interface SlideSpec {
  id: number;
  title: string;
  body: string;
  ctaLabel: string;
  isBrandSlide?: boolean;
}

const SLIDES: SlideSpec[] = [
  {
    id: 0,
    title: 'قانوني',
    body: 'افهم حقك، ببساطة',
    ctaLabel: 'التالي',
    isBrandSlide: true,
  },
  {
    id: 1,
    title: 'قلب على القانون بسهولة',
    body: 'قلب على أي قانون أو مادة أو حق بسرعة.',
    ctaLabel: 'التالي',
  },
  {
    id: 2,
    title: 'اسمع الشرح بالدارجة',
    body: 'اضغط على السماعة وسمع الشرح بالدارجة المغربية.',
    ctaLabel: 'ابدأ الآن',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete, onHaptic }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const touchStartX = useRef<number | null>(null);

  const currentSlide = SLIDES[activeIndex];
  const isLastSlide = activeIndex === SLIDES.length - 1;

  const finishOnboarding = () => {
    onHaptic?.('success');
    markOnboardingCompleted();
    onComplete();
  };

  const handleNext = () => {
    if (isLastSlide) {
      finishOnboarding();
      return;
    }
    onHaptic?.('tap');
    setDirection(1);
    setActiveIndex((prev) => Math.min(SLIDES.length - 1, prev + 1));
  };

  const handleSkip = () => {
    onHaptic?.('tap');
    markOnboardingCompleted();
    onComplete();
  };

  const goToSlide = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    onHaptic?.('tap');
    setDirection(targetIndex > activeIndex ? 1 : -1);
    setActiveIndex(targetIndex);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    // RTL swipe intuition: swipe right (positive deltaX) advances to next slide; swipe left goes back
    if (Math.abs(deltaX) < 44) return;
    if (deltaX > 0 && activeIndex < SLIDES.length - 1) {
      onHaptic?.('tap');
      setDirection(1);
      setActiveIndex((prev) => prev + 1);
    } else if (deltaX < 0 && activeIndex > 0) {
      onHaptic?.('tap');
      setDirection(-1);
      setActiveIndex((prev) => prev - 1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleSkip();
    } else if (e.key === 'ArrowLeft' && activeIndex < SLIDES.length - 1) {
      handleNext();
    } else if (e.key === 'ArrowRight' && activeIndex > 0) {
      goToSlide(activeIndex - 1);
    }
  };

  return (
    <div
      dir="rtl"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="شاشة الترحيب بتطبيق قانوني"
      className="relative min-h-[100dvh] w-full flex flex-col justify-between overflow-hidden bg-[#0B1E3D] text-white px-4 sm:px-6 pt-4 pb-6 pb-safe focus:outline-none"
    >
      {/* Subtle Moroccan Geometric Linework Backdrop (Low Contrast, Non-Distracting) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 20%, #E6C767 1px, transparent 1px), linear-gradient(30deg, rgba(230,199,103,0.45) 1px, transparent 1px), linear-gradient(150deg, rgba(230,199,103,0.45) 1px, transparent 1px)',
          backgroundSize: '40px 40px, 56px 56px, 56px 56px',
        }}
      />

      {/* Top Bar: Step Indicator + Skip Action */}
      <header className="relative z-10 w-full max-w-lg mx-auto flex items-center justify-between gap-4">
        <span className="text-sm font-semibold text-[#E6C767] tabular-nums">
          {activeIndex + 1} / {SLIDES.length}
        </span>

        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[44px] min-w-[44px] px-4 rounded-xl text-base font-bold font-ui text-white/90 hover:text-[#E6C767] hover:bg-white/10 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          تخطي
        </button>
      </header>

      {/* Main Focal Card Stage */}
      <main className="relative z-10 flex-1 w-full max-w-lg mx-auto flex items-center justify-center py-4">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.section
            key={currentSlide.id}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? -24 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction > 0 ? 24 : -24 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full rounded-3xl bg-white dark:bg-[#0D1A33] text-[#0B1E3D] dark:text-slate-100 border border-[#C8A24A]/45 shadow-2xl p-6 sm:p-9 text-center space-y-6"
          >
            {/* Visual Centerpiece per Slide */}
            {activeIndex === 0 && (
              <div className="space-y-5">
                <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 rounded-3xl border-2 border-[#C8A24A]/40 rotate-6"
                  />
                  <div className="relative w-22 h-22 rounded-3xl bg-[#0B1E3D] text-[#E6C767] border border-[#C8A24A] shadow-lg flex items-center justify-center">
                    <Scale className="w-11 h-11" />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h1 className="font-brand text-[34px] sm:text-[38px] font-bold leading-[1.35] text-[#0B1E3D] dark:text-[#E6C767]">
                    {currentSlide.title}
                  </h1>
                  <p
                    className="font-prose text-[18px] sm:text-[20px] font-semibold text-slate-600 dark:text-slate-200 max-w-xs mx-auto"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.body}
                  </p>
                </div>
              </div>
            )}

            {activeIndex === 1 && (
              <div className="space-y-5">
                <div className="w-24 h-24 rounded-3xl bg-[#0B1E3D] text-[#E6C767] border border-[#C8A24A]/60 shadow-lg mx-auto flex items-center justify-center">
                  <Search className="w-10 h-10" />
                </div>

                <div className="mx-auto max-w-xs rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#FAF8F4] dark:bg-[#071124] px-4 py-3 flex items-center justify-between gap-3 text-right">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-ui text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                      بحث ذكي وسريع
                    </p>
                    <p className="font-ui text-sm font-semibold text-[#0B1E3D] dark:text-slate-100 truncate">
                      الشغل · الأسرة · الكراء · السير
                    </p>
                  </div>
                  <BookOpen className="w-5 h-5 text-[#C8A24A] shrink-0" />
                </div>

                <div className="space-y-2.5">
                  <h1
                    className="font-heading text-[24px] sm:text-[26px] font-extrabold leading-snug text-[#0B1E3D] dark:text-slate-100"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.title}
                  </h1>
                  <p
                    className="font-prose text-slate-600 dark:text-slate-300 max-w-xs mx-auto"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.body}
                  </p>
                </div>
              </div>
            )}

            {activeIndex === 2 && (
              <div className="space-y-5">
                <div className="w-24 h-24 rounded-3xl bg-[#0B1E3D] text-[#E6C767] border border-[#C8A24A]/60 shadow-lg mx-auto flex items-center justify-center">
                  <Volume2 className="w-10 h-10" />
                </div>

                <div className="mx-auto max-w-xs rounded-2xl border border-[#C8A24A]/40 bg-[#C8A24A]/12 dark:bg-[#C8A24A]/15 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#0B1E3D] text-[#E6C767] flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </span>
                    <span className="font-ui text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                      استمع بالدارجة المغربية
                    </span>
                  </div>
                  <div aria-hidden="true" className="flex items-end gap-1 h-4">
                    <span className="w-1 h-2 rounded-full bg-[#C8A24A]" />
                    <span className="w-1 h-4 rounded-full bg-[#C8A24A]" />
                    <span className="w-1 h-2.5 rounded-full bg-[#C8A24A]" />
                    <span className="w-1 h-3.5 rounded-full bg-[#C8A24A]" />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h1
                    className="font-heading text-[24px] sm:text-[26px] font-extrabold leading-snug text-[#0B1E3D] dark:text-slate-100"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.title}
                  </h1>
                  <p
                    className="font-prose text-slate-600 dark:text-slate-300 max-w-xs mx-auto"
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.body}
                  </p>
                </div>
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      {/* Bottom Thumb Zone: Slide Indicators + Primary Action */}
      <footer className="relative z-10 w-full max-w-lg mx-auto space-y-4">
        {/* Slide Dot Indicators */}
        <div
          role="tablist"
          aria-label="شرائح الترحيب"
          className="flex items-center justify-center gap-1"
        >
          {SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`الشريحة ${idx + 1} من ${SLIDES.length}: ${slide.title}`}
                onClick={() => goToSlide(idx)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all duration-200 ${
                    isActive ? 'w-8 bg-[#C8A24A]' : 'w-2.5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Primary CTA Button */}
        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[54px] px-6 rounded-2xl bg-[#C8A24A] hover:bg-[#D4AF37] text-[#071124] font-bold text-base font-ui shadow-lg inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
        >
          {isLastSlide ? (
            <>
              <Sparkles className="w-5 h-5 shrink-0" />
              <span>{currentSlide.ctaLabel}</span>
            </>
          ) : (
            <>
              <span>{currentSlide.ctaLabel}</span>
              <ArrowLeft className="w-5 h-5 shrink-0" />
            </>
          )}
        </button>
      </footer>
    </div>
  );
};
