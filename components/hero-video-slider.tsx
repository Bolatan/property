'use client';

import { useEffect, useState } from 'react';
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
      'https://videos.pexels.com/video-files/3130284/3130284-hd_1920_1080_30fps.mp4',
    poster:
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1920&q=85',
  },
  {
    title: 'Find a place to',
    highlight: 'Call Home',
    description:
      'Discover thoughtfully selected homes and apartments in thriving communities, backed by guidance you can trust.',
    location: 'Verified homes · Personal guidance',
    video:
      'https://videos.pexels.com/video-files/3129671/3129671-hd_1920_1080_30fps.mp4',
    poster:
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1920&q=85',
  },
  {
    title: 'Build your future with',
    highlight: 'Confidence',
    description:
      'Explore land and investment opportunities across Nigeria with clear information and a team ready to help.',
    location: 'Land · Homes · Investment',
    video:
      'https://videos.pexels.com/video-files/3130282/3130282-hd_1920_1080_30fps.mp4',
    poster:
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1920&q=85',
  },
];

const SLIDE_DURATION_MS = 9000;

export default function HeroVideoSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const activeSlide = slides[activeIndex];

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const showSlide = (index: number) => {
    setActiveIndex((index + slides.length) % slides.length);
  };

  return (
    <section
      aria-label="Featured properties"
      aria-roledescription="carousel"
      className="relative flex min-h-[92vh] items-center overflow-hidden bg-slate-950 text-white"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
        style={{ backgroundImage: `url('${imgSrc(activeSlide.poster)}')` }}
        aria-hidden="true"
      />
      <video
        key={activeSlide.video}
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster={imgSrc(activeSlide.poster)}
        aria-hidden="true"
      >
        <source src={activeSlide.video} type="video/mp4" />
      </video>
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/25" />
      <div className="absolute inset-0 bg-black/10" />

      <div className="relative mx-auto w-full max-w-7xl px-4 py-32 sm:px-6 lg:px-8">
        <div
          key={activeIndex}
          className="max-w-2xl animate-fade-in"
          aria-live="polite"
          aria-atomic="true"
        >
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm backdrop-blur">
            <MapPin className="h-4 w-4 text-accent" /> {activeSlide.location}
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.1] sm:text-6xl lg:text-7xl">
            {activeSlide.title}{' '}
            <span className="text-accent">{activeSlide.highlight}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            {activeSlide.description}
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-accent px-8 py-6 text-base font-semibold hover:bg-accent/90"
            >
              <Link href="/properties">
                Browse Properties <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-white/40 bg-white/10 px-8 py-6 text-base font-semibold text-white backdrop-blur hover:bg-white/20 hover:text-white"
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
            aria-label={isPaused ? 'Resume slide rotation' : 'Pause slide rotation'}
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
