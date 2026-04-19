const { friendlyTime, formatTime } = require('../../src/components/filters');

describe('Frontend - Time Filters', () => {
  beforeAll(() => {
    jest.useFakeTimers('modern');
    jest.setSystemTime(new Date('2026-04-19T12:00:00'));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  describe('friendlyTime', () => {
    test('should return "刚刚" for time within 3 minutes', () => {
      const now = Date.now();
      const oneMinuteAgo = now - 60 * 1000;
      const twoMinutesAgo = now - 2 * 60 * 1000;
      
      expect(friendlyTime(oneMinuteAgo)).toBe('刚刚');
      expect(friendlyTime(twoMinutesAgo)).toBe('刚刚');
    });

    test('should return minutes ago for time between 3 minutes and 1 hour', () => {
      const now = Date.now();
      const fiveMinutesAgo = now - 5 * 60 * 1000;
      const thirtyMinutesAgo = now - 30 * 60 * 1000;
      const fiftyNineMinutesAgo = now - 59 * 60 * 1000;
      
      expect(friendlyTime(fiveMinutesAgo)).toBe('5分钟前');
      expect(friendlyTime(thirtyMinutesAgo)).toBe('30分钟前');
      expect(friendlyTime(fiftyNineMinutesAgo)).toBe('59分钟前');
    });

    test('should return hours ago for time between 1 hour and 24 hours', () => {
      const now = Date.now();
      const oneHourAgo = now - 60 * 60 * 1000;
      const twelveHoursAgo = now - 12 * 60 * 60 * 1000;
      const twentyThreeHoursAgo = now - 23 * 60 * 60 * 1000;
      
      expect(friendlyTime(oneHourAgo)).toBe('1小时前');
      expect(friendlyTime(twelveHoursAgo)).toBe('12小时前');
      expect(friendlyTime(twentyThreeHoursAgo)).toBe('23小时前');
    });

    test('should return days ago for time between 1 day and 3 days', () => {
      const now = Date.now();
      const oneDayAgo = now - 24 * 60 * 60 * 1000;
      const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
      
      expect(friendlyTime(oneDayAgo)).toBe('1天前');
      expect(friendlyTime(twoDaysAgo)).toBe('2天前');
    });

    test('should return formatted date for time more than 3 days', () => {
      const april15 = new Date('2026-04-15T12:00:00').getTime();
      const january1 = new Date('2026-01-01T12:00:00').getTime();
      const december25 = new Date('2025-12-25T12:00:00').getTime();
      
      expect(friendlyTime(april15)).toBe('2026.4.15');
      expect(friendlyTime(january1)).toBe('2026.1.1');
      expect(friendlyTime(december25)).toBe('2025.12.25');
    });
  });

  describe('formatTime', () => {
    test('should format time with full date and time', () => {
      const testDate = new Date('2026-04-19T14:30:45').getTime();
      expect(formatTime(testDate)).toBe('2026.4.19 14:30:45');
    });

    test('should pad single digit hours, minutes, seconds with leading zero', () => {
      const earlyMorning = new Date('2026-01-05T09:05:08').getTime();
      const midnight = new Date('2026-12-31T00:00:00').getTime();
      
      expect(formatTime(earlyMorning)).toBe('2026.1.5 09:05:08');
      expect(formatTime(midnight)).toBe('2026.12.31 00:00:00');
    });

    test('should handle different months correctly', () => {
      const march = new Date('2026-03-15T12:00:00').getTime();
      const october = new Date('2026-10-15T12:00:00').getTime();
      
      expect(formatTime(march)).toBe('2026.3.15 12:00:00');
      expect(formatTime(october)).toBe('2026.10.15 12:00:00');
    });

    test('should handle boundary values', () => {
      const yearEnd = new Date('2026-12-31T23:59:59').getTime();
      const yearStart = new Date('2026-01-01T00:00:00').getTime();
      
      expect(formatTime(yearEnd)).toBe('2026.12.31 23:59:59');
      expect(formatTime(yearStart)).toBe('2026.1.1 00:00:00');
    });
  });
});
