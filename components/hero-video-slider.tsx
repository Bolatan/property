'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Pause,
  Play,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { imgSrc } from '@/lib/img-src';

const slides = [
  {
    title: 'Turning Properties into',
    highlight: 'Possibilities',
    description:
      'More than a real estate company — your trusted partner in land ownership, home acquisition, wealth creation and development across Nigeria and beyond.',
    location: 'Lagos · Ogun · Ibeju-Lekki',
    video:
      '/hero/lagos-skyline.mp4',
    poster:
      '/hero/lagos-skyline.jpg',
  },
  {
    title: 'Find a place to',
    highlight: 'Call Home',
    description:
      'Discover thoughtfully selected homes and apartments in thriving communities, backed by guidance you can trust.',
    location: 'Verified homes · Personal guidance',
    video:
      '/hero/lagos-residential.mp4',
    poster:
      '/hero/lagos-residential.jpg',
  },
  {
    title: 'Build your future with',
    highlight: 'Confidence',
    description:
      'Explore land and investment opportunities across Nigeria with clear information and a team ready to help.',
    location: 'Land · Homes · Investment',
    video:
      '/hero/lagos-ibeju.mp4',
    poster:
      '/hero/lagos-ibeju.jpg',
  },
];

const SLIDE_DURATION_MS = 9000;

export default function HeroVideoSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const mediaRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeSlide = slides[activeIndex];
  const rotationPaused = isPaused || isHovered || hasFocus || !motionAllowed;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => setMotionAllowed(!preference.matches);
    syncPreference();
    preference.addEventListener('change', syncPreference);
    return () => preference.removeEventListener('change', syncPreference);
  }, []);

  useEffect(() => {
    if (!motionAllowed) return;
    let frame = 0;
    const media = mediaRef.current;
    const update = () => {
      frame = 0;
      if (media) media.style.transform = `translateY(${Math.min(Math.max(window.scrollY, 0) * 0.10, 72)}px)`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
      if (media) media.style.transform = '';
    };
  }, [motionAllowed]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPaused) video.pause();
    else if (motionAllowed) void video.play().catch(() => {});
  }, [activeIndex, isPaused, motionAllowed]);

  useEffect(() => {
    if (rotationPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [rotationPaused]);

  const showSlide = (index: number) => {
    setActiveIndex((index + slides.length) % slides.length);
  };

  return (
    <section
      aria-label="Featured properties"
      aria-roledescription="carousel"
      className="oik-dark-surface relative flex min-h-[92svh] items-center overflow-hidden bg-slate-950 text-white"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setIsHovered(true); }}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={() => setHasFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
      }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
        style={{ backgroundImage: `url('${imgSrc(activeSlide.poster)}')` }}
        aria-hidden="true"
      />
      <div ref={mediaRef} className="hero-parallax absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          key={activeSlide.poster}
          className="hero-media-entry absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${imgSrc(activeSlide.poster)}')` }}
        />
        {motionAllowed && (
          <video
            ref={videoRef}
            key={activeSlide.video}
            className="hero-media-entry absolute inset-0 h-full w-full object-cover"
            autoPlay={!isPaused}
            muted
            loop
            playsInline
            preload="metadata"
            poster={imgSrc(activeSlide.poster)}
            aria-hidden="true"
          >
            <source src={activeSlide.video} type="video/mp4" />
          </video>
        )}
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/25" />
      <div className="absolute inset-0 bg-black/10" />

      <div className="relative mx-auto w-full max-w-7xl px-4 py-32 sm:px-6 lg:px-8">
        <div
          key={activeIndex}
          className="max-w-2xl"
          aria-live={rotationPaused ? 'polite' : 'off'}
          aria-atomic="true"
        >
          <p className="hero-reveal mb-4 inline-flex items-center gap-2 border-l border-accent pl-4 text-sm tracking-wide text-white/90">
            <MapPin className="h-4 w-4 text-accent" /> {activeSlide.location}
          </p>
          <h1 className="hero-reveal-title font-display text-4xl font-medium leading-[1.12] sm:text-6xl lg:text-7xl">
            {activeSlide.title}{' '}
            <span className="text-accent">{activeSlide.highlight}</span>
          </h1>
          <p className="hero-reveal hero-reveal-description mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            {activeSlide.description}
          </p>
          <div className="hero-reveal hero-reveal-actions mt-10 flex flex-wrap gap-4">
            <Button
              asChild
              size="lg"
              className="rounded-sm bg-accent px-8 py-6 text-base font-medium text-accent-foreground hover:bg-accent/90"
            >
              <Link href="/properties">
                Browse Properties <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-sm border-white/40 bg-white/10 px-8 py-6 text-base font-medium text-white backdrop-blur hover:bg-white/20 hover:text-white"
            >
              <a href="#contact">Book a Consultation</a>
            </Button>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-6 z-10 mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2" aria-label="Choose a slide">
          {slides.map((slide, index) => (
            <button
              key={slide.highlight}
              type="button"
              onClick={() => showSlide(index)}
              aria-label={`Show slide ${index + 1}: ${slide.highlight}`}
              aria-current={index === activeIndex ? 'true' : undefined}
              className={`h-1.5 rounded-full transition-all ${
                index === activeIndex ? 'w-10 bg-accent' : 'w-5 bg-white/60 hover:bg-white'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => showSlide(activeIndex - 1)}
            aria-label="Previous slide"
            className="rounded-full bg-black/25 text-white hover:bg-black/50 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => showSlide(activeIndex + 1)}
            aria-label="Next slide"
            className="rounded-full bg-black/25 text-white hover:bg-black/50 hover:text-white"
          >
            <ArrowRight className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsPaused((paused) => !paused)}
            disabled={!motionAllowed}
            aria-label={!motionAllowed ? 'Automatic rotation disabled by reduced motion preference' : isPaused ? 'Resume slide rotation' : 'Pause slide rotation'}
            className="rounded-full bg-black/25 text-white hover:bg-black/50 hover:text-white"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      <a
        href="#featured-properties"
        aria-label="Scroll to featured properties"
        className="absolute bottom-7 left-1/2 z-10 hidden -translate-x-1/2 text-white/70 transition hover:text-white lg:block"
      >
        <ArrowDown className="h-5 w-5" />
      </a>
    </section>
  );
}
