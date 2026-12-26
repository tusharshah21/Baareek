'use client';

import { useRef, type RefObject } from 'react';
import type { ScreenText } from 'label-core';
import { useWords } from './language.tsx';
import { Button } from './ui.tsx';

type Props = { label: ScreenText; onFile: (file: File) => void };

/** The camera first, and the gallery for a photo that someone sent. */
export function TakePhoto({ label, onFile }: Props) {
  const { say } = useWords();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const input = (ref: RefObject<HTMLInputElement | null>, capture?: 'environment') => (
    <input
      ref={ref}
      type="file"
      hidden
      accept="image/jpeg,image/png"
      {...(capture && { capture })}
      onChange={({ target }) => {
        const [file] = target.files ?? [];
        target.value = '';
        if (file) onFile(file);
      }}
    />
  );
  return (
    <>
      {input(camera, 'environment')}
      {input(gallery)}
      <Button icon="camera" isMain onClick={() => camera.current?.click()}>
        {say(label)}
      </Button>
      <Button icon="gallery" onClick={() => gallery.current?.click()}>
        {say('photo.choose')}
      </Button>
    </>
  );
}
