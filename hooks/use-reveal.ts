'use client';

import { useEffect } from 'react';

const selector = '.animate-fade-up';

export function useReveal() {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches || !('IntersectionObserver' in window)) return;

    const pending = new Set<Element>();
    const reveal = (element: Element) => {
      element.classList.add('is-visible');
      pending.delete(element);
      observer.unobserve(element);
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) reveal(entry.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });

    const register = (element: Element) => {
      if (element.classList.contains('is-visible') || pending.has(element)) return;
      // Never hide content already visible (including restored scroll positions).
      if (element.getBoundingClientRect().top < window.innerHeight * 0.9 || preference.matches) {
        element.classList.add('is-visible');
        return;
      }
      pending.add(element);
      element.classList.add('reveal-pending');
      observer.observe(element);
    };
    document.querySelectorAll(selector).forEach(register);

    // Filtered listings and "load more" cards may arrive after the first render.
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (!(node instanceof Element)) continue;
          if (node.matches(selector)) register(node);
          node.querySelectorAll(selector).forEach(register);
        }
      }
      pending.forEach((element) => {
        if (!element.isConnected) {
          observer.unobserve(element);
          pending.delete(element);
        }
      });
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    const onPreferenceChange = () => {
      if (preference.matches) pending.forEach(reveal);
    };
    preference.addEventListener('change', onPreferenceChange);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      preference.removeEventListener('change', onPreferenceChange);
      pending.forEach((element) => element.classList.remove('reveal-pending'));
    };
  }, []);
}
