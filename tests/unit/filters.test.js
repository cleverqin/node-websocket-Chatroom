const { friendlyTime, formatTime } = require('../../src/components/filters');

describe('Filters - friendlyTime', () => {
  beforeEach(() => {
    jest.useFakeTimers('modern');
    jest.setSystemTime(new Date('2026-04-19T12:00:00'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('should return "刚刚" for time within 3 minutes', () => {
    const now = new Date().getTime();
    const oneMinuteAgo = now - 60 * 1000;
    
    expect(friendlyTime(oneMinuteAgo)).toBe('刚刚');
  });

  test('should return minutes ago for time between 3 minutes and 1 hour', () => {
    const now = new Date().getTime();
    const fiveMinutesAgo = now - 5 * 60 * 1000;
    const thirtyMinutesAgo = now - 30 * 60 * 1000;
    
    expect(friendlyTime(fiveMinutesAgo)).toBe('5分钟前');
    expect(friendlyTime(thirtyMinutesAgo)).toBe('30分钟前');
  });

  test('should return hours ago for time between 1 hour and 24 hours', () => {
    const now = new Date().getTime();
    const twoHoursAgo = now - 2 * 60 * 60 * 1000;
    const twelveHoursAgo = now - 12 * 60 * 60 * 1000;
    
    expect(friendlyTime(twoHoursAgo)).toBe('2小时前');
    expect(friendlyTime(twelveHoursAgo)).toBe('12小时前');
  });

  test('should return days ago for time between 1 day and 3 days', () => {
    const now = new Date().getTime();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
    
    expect(friendlyTime(oneDayAgo)).toBe('1天前');
    expect(friendlyTime(twoDaysAgo)).toBe('2天前');
  });

  test('should return formatted date for time more than 3 days', () => {
    const date = new Date('2026-04-15T12:00:00');
    
    expect(friendlyTime(date.getTime())).toBe('2026.4.15');
  });
});

describe('Filters - formatTime', () => {
  test('should format time correctly', () => {
    const date = new Date('2026-04-19T14:30:45');
    
    expect(formatTime(date.getTime())).toBe('2026.4.19 14:30:45');
  });

  test('should pad single digit hours, minutes, seconds', () => {
    const date = new Date('2026-01-05T09:05:08');
    
    expect(formatTime(date.getTime())).toBe('2026.1.5 09:05:08');
  });

  test('should handle different date formats', () => {
    const date1 = new Date('2025-12-31T23:59:59');
    const date2 = new Date('2024-06-15T00:00:00');
    
    expect(formatTime(date1.getTime())).toBe('2025.12.31 23:59:59');
    expect(formatTime(date2.getTime())).toBe('2024.6.15 00:00:00');
  });
});
