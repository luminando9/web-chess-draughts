import { describe, expect, it } from 'vitest';
import { createClock, formatTime } from '../src/clock';

describe('clock', () => {
  it('starts with the first move, which is free', () => {
    let time = 0;
    const clock = createClock({ minutes: 3, increment: 2 }, () => time);
    time = 60_000;
    expect(clock.remaining('white')).toBe(180_000);
    clock.press('white');
    expect(clock.running()).toBe('black');
    expect(clock.remaining('white')).toBe(180_000);
  });

  it('runs only for the player to move and adds the increment', () => {
    let time = 0;
    const clock = createClock({ minutes: 3, increment: 2 }, () => time);
    clock.press('white');
    time = 10_000;
    expect(clock.remaining('black')).toBe(170_000);
    clock.press('black');
    expect(clock.remaining('black')).toBe(172_000);
    time = 15_000;
    expect([clock.remaining('white'), clock.remaining('black')]).toEqual([175_000, 172_000]);
    clock.stop();
    time = 99_000;
    expect(clock.remaining('white')).toBe(175_000);
  });

  it('never goes below zero', () => {
    let time = 0;
    const clock = createClock({ minutes: 1, increment: 0 }, () => time);
    clock.press('white');
    time = 90_000;
    expect(clock.remaining('black')).toBe(0);
  });

  it('shows 0:00 only when time is over', () => {
    expect([600_000, 65_000, 9_001, 1, 0].map(formatTime)).toEqual(['10:00', '1:05', '0:10', '0:01', '0:00']);
  });
});
