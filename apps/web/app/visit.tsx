'use client';

import { Button, TopBar } from './ui.tsx';

/** One visit: photo, typing, checked sentences. Nothing is saved, so closing the page loses it. */
export function Visit({ isPractice }: { isPractice: boolean }) {
  return (
    <>
      <TopBar />
      {isPractice && <p className="practice">Practice. Your photo is not read. You will use a made-up label.</p>}
      <main>
        <h1>Read a pesticide label</h1>
        <p>First, find the table of crops and doses on the pack or the paper inside.</p>
        <Button icon="camera" isMain>
          Take a photo of the table
        </Button>
      </main>
    </>
  );
}
