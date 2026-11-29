import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { forgetForTests, markIntroSeen, markTourSeen, replayIntro, stageFor } from '../onboarding/introTour';
import OnboardingGate from '../onboarding/OnboardingGate';
import Intro, { SLIDES } from '../onboarding/Intro';
import Tour, { STOPS } from '../onboarding/Tour';

beforeEach(() => forgetForTests());

describe('store', () => {
  it('moves intro -> tour -> done, per id, and survives a reload', () => {
    expect(stageFor('a')).toBe('intro');
    markIntroSeen('a');
    expect(stageFor('a')).toBe('tour');
    markTourSeen('a');
    forgetForTests();
    expect(stageFor('a')).toBe('done');
    expect(stageFor('b')).toBe('intro');
    replayIntro('a');
    expect(stageFor('a')).toBe('intro');
  });

  it('remembers for this visit when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    markIntroSeen('c');
    expect(stageFor('c')).toBe('tour');
  });
});

describe('intro', () => {
  const open = () => {
    const props = { onTour: vi.fn(), onSkip: vi.fn() };
    render(<Intro {...props} />);
    return { ...props, dialog: screen.getByRole('dialog') };
  };
  const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

  it('opens on slide 1 with focus inside', () => {
    const { dialog } = open();
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
    expect(document.activeElement).toBe(dialog);
  });

  it('keeps the agreed copy', () => {
    expect(SLIDES.map((s) => s.title)).toEqual([
      'See which seats are taken',
      'Act on the seats that stay empty',
      'What is real in this demo',
    ]);
    expect(SLIDES[2].text).toContain('Suggestions are written samples, not live AI.');
  });

  it('slides in from the side you move towards, and offers the tour at the end', () => {
    const { onTour } = open();
    click('Next');
    expect(document.querySelector('.ob-body').className).toContain('ob-in-next');
    click('Back');
    expect(document.querySelector('.ob-body').className).toContain('ob-in-back');
    click('Next');
    click('Next');
    click('Take a quick tour');
    expect(onTour).toHaveBeenCalled();
  });

  it('skips on Escape and loops Tab inside', () => {
    const { dialog, onSkip } = open();
    const buttons = dialog.querySelectorAll('button');
    buttons[buttons.length - 1].focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onSkip).toHaveBeenCalled();
  });

  it('ships the keyframes together with the reduced-motion rules', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'onboarding', 'onboarding.css'), 'utf-8');
    for (const name of ['intro-draw', 'intro-rise', 'intro-pop', 'ob-in-next', 'ob-in-back', 'ob-float']) {
      expect(css).toContain(`@keyframes ${name}`);
    }
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation-delay: 0s !important/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation-iteration-count: 1 !important/);
  });
});

describe('tour', () => {
  // jsdom has no layout, so marked controls are given a box.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function box() {
      const size = this.dataset?.tour ? 50 : 0;
      return { top: 10, left: 10, width: size, height: size };
    });
  });

  it('visits the stops that exist and skips the absent ones', () => {
    const onDone = vi.fn();
    render(
      <>
        <div data-tour="seatmap" />
        <div data-tour="edit" />
        <Tour onDone={onDone} />
      </>
    );
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.getByText(STOPS[0].title)).toBeTruthy();
    expect(screen.getByTestId('spotlight')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Map your own seats')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalled();
  });

  it('ends on Escape', () => {
    const onDone = vi.fn();
    render(
      <>
        <div data-tour="seatmap" />
        <Tour onDone={onDone} />
      </>
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onDone).toHaveBeenCalled();
  });
});

describe('gate', () => {
  it('makes the page inert until the visitor is done, and replays on request', () => {
    render(
      <OnboardingGate>
        <main id="main" tabIndex={-1}>page</main>
      </OnboardingGate>
    );
    const page = screen.getByTestId('page');
    expect(page.hasAttribute('inert')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(page.hasAttribute('inert')).toBe(false);
    expect(document.activeElement.id).toBe('main');
    act(() => replayIntro());
    expect(screen.getByRole('dialog', { name: 'Welcome to CrowdView AI' })).toBeTruthy();
  });
});
