import { describe, it, expect, vi } from 'vitest';
import { createErrorReport } from './createErrorReport.js';
import { ERRORS } from '../config.js';

const setup = () => {
  const track = vi.fn();
  return { track, report: createErrorReport({ track }) };
};

describe('createErrorReport', () => {
  it('sends js_error with kind, message, source file name and line', () => {
    const { track, report } = setup();
    report.onError({
      message: 'Uncaught TypeError: x is undefined',
      filename: 'https://site.app/assets/main-abc.js?v=1',
      lineno: 12,
      error: new TypeError('x is undefined'),
    });
    expect(track).toHaveBeenCalledWith('js_error', {
      kind: 'error', message: 'TypeError: x is undefined', source: 'main-abc.js', line: 12,
    });
  });

  it('reports a rejection with an Error or a plain value', () => {
    const { track, report } = setup();
    report.onRejection({ reason: new Error('boom') });
    report.onRejection({ reason: 'nope' });
    report.onRejection({ reason: undefined });
    expect(track).toHaveBeenNthCalledWith(1, 'js_error', { kind: 'rejection', message: 'Error: boom', source: '', line: 0 });
    expect(track.mock.calls[1][1].message).toBe('nope');
    expect(track.mock.calls[2][1].message).toBe('undefined');
  });

  it('strips query strings and hashes from URLs in the message', () => {
    const { track, report } = setup();
    report.onError({ message: 'failed at https://site.app/?c=840-abc&n=Jolly+Elf+42#x today' });
    const { message } = track.mock.calls[0][1];
    expect(message).toContain('https://site.app/');
    expect(message).not.toContain('n=');
    expect(message).not.toContain('Jolly');
  });

  it('cuts long messages to MESSAGE_MAX_CHARS', () => {
    const { track, report } = setup();
    report.onError({ message: 'a'.repeat(1000) });
    expect(track.mock.calls[0][1].message.length).toBe(ERRORS.MESSAGE_MAX_CHARS);
  });

  it('sends the same kind and message only once', () => {
    const { track, report } = setup();
    report.onError({ message: 'same' });
    report.onError({ message: 'same' });
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('sends at most MAX_PER_PAGE events', () => {
    const { track, report } = setup();
    for (let i = 0; i < 10; i++) report.onError({ message: `error ${i}` });
    expect(track).toHaveBeenCalledTimes(ERRORS.MAX_PER_PAGE);
  });

  it('reports a lost WebGL context once', () => {
    const { track, report } = setup();
    report.onContextLost();
    report.onContextLost();
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('js_error', {
      kind: 'webglLost', message: 'WebGL context lost', source: '', line: 0,
    });
  });

  it('never throws, even on odd events', () => {
    const { report } = setup();
    expect(() => report.onError({})).not.toThrow();
    expect(() => report.onError(null)).not.toThrow();
    expect(() => report.onRejection(null)).not.toThrow();
  });

  it('never throws on values that cannot be turned into text', () => {
    const { track, report } = setup();
    const hostile = { toString() { throw new Error('no'); } };
    expect(() => report.onRejection({ reason: Object.create(null) })).not.toThrow();
    expect(() => report.onRejection({ reason: hostile })).not.toThrow();
    expect(() => report.onError({ message: hostile, filename: hostile, error: hostile })).not.toThrow();
    expect(track).not.toHaveBeenCalledWith('js_error', expect.objectContaining({ kind: 'webglLost' }));
  });

  it('never throws when track itself throws', () => {
    const report = createErrorReport({ track: () => { throw new Error('down'); } });
    expect(() => report.onError({ message: 'x' })).not.toThrow();
    expect(() => report.onContextLost()).not.toThrow();
  });
});
