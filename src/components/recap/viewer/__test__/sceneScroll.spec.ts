import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('../selected/scene-scroll.js', import.meta.url), 'utf8');
const fitSceneLayout = runInNewContext(`${source}\nfitSceneLayout`);

describe('fitSceneLayout', () => {
  it('fills both weekend columns in a tall viewport without a rows collection', () => {
    const layout = {
      cols: [
        { rows: [{ y: 250, height: 80 }], bottom: 330 },
        { rows: [{ y: 250, height: 60 }], bottom: 310 }
      ],
      bottom: 330
    };

    expect(fitSceneLayout(layout, 1200)).toBe(layout);
    expect(layout.bottom).toBe(1192);
    expect(layout.cols.map(col => col.rows.at(-1)!.y + col.rows.at(-1)!.height)).toEqual([1192, 1192]);
  });

  it('preserves overflowing columns without stretching them', () => {
    const layout = { cols: [{ rows: [{ y: 250, height: 80 }], bottom: 330 }], bottom: 330 };

    expect(fitSceneLayout(layout, 300)).toBe(layout);
    expect(layout.bottom).toBe(330);
    expect(layout.cols[0].rows[0].height).toBe(80);
  });

  it('continues fitting single-column scenes', () => {
    const layout = { rows: [{ y: 150, height: 80 }], bottom: 230 };

    expect(fitSceneLayout(layout, 600)).toBe(layout);
    expect(layout.bottom).toBe(592);
    expect(layout.rows[0].height).toBe(442);
  });
});
