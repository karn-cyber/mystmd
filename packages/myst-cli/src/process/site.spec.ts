import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VFile } from 'vfile';
import { ReferenceState } from 'myst-transforms';
import { Session } from '../session/session';
import { writeMystXRefJson } from './site';

let sitePath: string;
const session = new Session();

beforeEach(() => {
  sitePath = fs.mkdtempSync(path.join(os.tmpdir(), 'myst-xref-'));
  vi.spyOn(session, 'sitePath').mockReturnValue(sitePath);
});

afterEach(() => {
  fs.rmSync(sitePath, { recursive: true, force: true });
});

function readXRefs() {
  return JSON.parse(fs.readFileSync(path.join(sitePath, 'myst.xref.json')).toString());
}

describe('writeMystXRefJson', () => {
  it('includes page title and target title/enumerator', async () => {
    const state = new ReferenceState('page.md', {
      frontmatter: { title: 'My Page' },
      url: '/page',
      dataUrl: '/page.json',
      identifiers: ['page-label'],
      vfile: new VFile(),
    });
    state.addTarget({
      type: 'container',
      kind: 'figure',
      identifier: 'my-fig',
      label: 'my-fig',
      children: [
        {
          type: 'caption',
          children: [
            {
              type: 'paragraph',
              children: [
                // Added by enumeration before myst.xref.json is written
                {
                  type: 'captionNumber',
                  kind: 'figure',
                  children: [{ type: 'text', value: 'Figure 1:' }],
                },
                { type: 'text', value: 'A caption' },
              ],
            },
          ],
        },
      ],
    } as any);
    state.addTarget({
      type: 'heading',
      depth: 2,
      identifier: 'my-heading',
      label: 'my-heading',
      children: [{ type: 'text', value: 'My Heading' }],
    } as any);
    await writeMystXRefJson(session, [state]);
    const { references } = readXRefs();
    expect(references).toEqual([
      { kind: 'page', data: '/content/page.json', url: '/page', title: 'My Page' },
      {
        identifier: 'page-label',
        kind: 'page',
        data: '/content/page.json',
        url: '/page',
        title: 'My Page',
      },
      {
        identifier: 'my-fig',
        kind: 'figure',
        data: '/content/page.json',
        url: '/page',
        title: 'A caption',
        enumerator: '1',
      },
      {
        identifier: 'my-heading',
        kind: 'heading',
        data: '/content/page.json',
        url: '/page',
        title: 'My Heading',
      },
    ]);
  });
  it('omits title and enumerator when they are not available', async () => {
    const state = new ReferenceState('page.md', {
      url: '/page',
      dataUrl: '/page.json',
      vfile: new VFile(),
    });
    await writeMystXRefJson(session, [state]);
    const { references } = readXRefs();
    expect(references).toEqual([{ kind: 'page', data: '/content/page.json', url: '/page' }]);
  });
});
