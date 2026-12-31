// The nights of Denver, checked against the time zone of Node for two years.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { msToMidnight, nightKey, nightOfText } from '../src/server/calendar.js';

const real = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit' });
test('the night is the date in Denver, also around a change of the clock', () => {
    for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2028, 0, 1); ms += 1800000) assert.equal(nightKey(ms), real.format(ms));
});
test('the next night begins after the time that is left, and not a moment earlier', () => {
    for (let ms = Date.UTC(2026, 0, 1, 0, 7); ms < Date.UTC(2028, 0, 1); ms += 3 * 3600000) {
        const left = msToMidnight(ms);
        assert.ok(left > 0 && left <= 25 * 3600000);
        assert.equal(nightKey(ms + left - 1), nightKey(ms));
        assert.notEqual(nightKey(ms + left), nightKey(ms));
    }
});
test('a date text of the platform is in UTC', () => {
    assert.equal(nightOfText('2026-12-25 03:10:00'), '2026-12-24');
    assert.equal(nightOfText(''), '');
});
