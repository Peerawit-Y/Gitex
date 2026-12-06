import { useEffect, useRef, useState } from 'react';
import catSheet from '../assets/pets/cat.png';
import dogSheet from '../assets/pets/dog.png';
import foxSheet from '../assets/pets/fox.png';

export type PetSpecies = 'cat' | 'dog' | 'fox';

interface GitPetProps {
  species: PetSpecies;
  trackY: number;
  maxX: number;
  latestCommitHash: string | null;
  latestIsMerge: boolean;
}

const PET_SHEETS: Record<PetSpecies, string> = {
  cat: catSheet,
  dog: dogSheet,
  fox: foxSheet,
};

const PET_QUOTES: Record<PetSpecies, string[]> = {
  cat: ['Purr~ ♥', 'Meow! ✨', 'Clean commit!', 'Mrrp~ 🐾'],
  dog: ['Woof! ♥', 'Good code! 🦴', 'Bark! ✨', 'Happy tail! 🐾'],
  fox: ['Yip! ♥', 'Clever fix! ✨', 'Fluffy! 🦊', 'Nice git! 🐾'],
};

// Frame indices in 5-frame horizontal sprite sheet (320x64 -> 5 x 64x64):
// 0 = idle sitting, 1 = walk step 1, 2 = walk step 2, 3 = happy jump, 4 = sleeping
const FRAME_DISPLAY_SIZE = 44;

export function GitPet({
  species,
  trackY,
  maxX,
  latestCommitHash,
  latestIsMerge,
}: GitPetProps) {
  const safeMaxX = Math.max(180, maxX - 60);
  const [x, setX] = useState<number>(() => Math.max(40, safeMaxX - 120));
  const [dir, setDir] = useState<1 | -1>(1);
  const [mood, setMood] = useState<'walk' | 'sit' | 'jump' | 'nap'>('walk');
  const [walkToggle, setWalkToggle] = useState<boolean>(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const prevHashRef = useRef<string | null>(latestCommitHash);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBubble = (text: string, duration = 2200) => {
    setBubble(text);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(null), duration);
  };

  // Celebrate when a new commit or merge arrives!
  useEffect(() => {
    if (prevHashRef.current && latestCommitHash && prevHashRef.current !== latestCommitHash) {
      setMood('jump');
      showBubble(latestIsMerge ? '🎉 Merged!' : '+1 commit! ✨', 2800);
      const t = setTimeout(() => setMood('walk'), 1400);
      prevHashRef.current = latestCommitHash;
      return () => clearTimeout(t);
    }
    prevHashRef.current = latestCommitHash;
  }, [latestCommitHash, latestIsMerge]);

  // Patrol walk / sit / nap cycle along the main branch rail
  useEffect(() => {
    const interval = setInterval(() => {
      if (mood === 'jump') return;

      const roll = Math.random();
      if (mood === 'walk') {
        if (roll < 0.06) {
          setMood('sit');
          return;
        }
        if (roll < 0.1) {
          setMood('nap');
          return;
        }
        setWalkToggle((t) => !t);
        setX((prev) => {
          const next = prev + dir * 14;
          if (next >= safeMaxX) {
            setDir(-1);
            return safeMaxX;
          }
          if (next <= 36) {
            setDir(1);
            return 36;
          }
          return next;
        });
      } else if (mood === 'sit' && roll < 0.25) {
        setMood('walk');
      } else if (mood === 'nap' && roll < 0.15) {
        setMood('sit');
      }
    }, 360);

    return () => clearInterval(interval);
  }, [dir, mood, safeMaxX]);

  const handlePetClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMood('jump');
    const quotes = PET_QUOTES[species];
    showBubble(quotes[Math.floor(Math.random() * quotes.length)]);
    setTimeout(() => setMood('walk'), 950);
  };

  let frameIndex = 0;
  if (mood === 'walk') frameIndex = walkToggle ? 1 : 2;
  else if (mood === 'jump') frameIndex = 3;
  else if (mood === 'nap') frameIndex = 4;
  else frameIndex = 0;

  return (
    <div
      className={`gitex-pet gitex-pet-${mood}`}
      style={{
        left: x,
        top: trackY - 62,
      }}
      onClick={handlePetClick}
      title="Click to pet!"
    >
      {bubble && <div className="gitex-pet-bubble">{bubble}</div>}
      <div
        className="gitex-pet-frame"
        style={{
          width: FRAME_DISPLAY_SIZE,
          height: FRAME_DISPLAY_SIZE,
          backgroundImage: `url(${PET_SHEETS[species]})`,
          backgroundSize: `${FRAME_DISPLAY_SIZE * 5}px ${FRAME_DISPLAY_SIZE}px`,
          backgroundPosition: `${-frameIndex * FRAME_DISPLAY_SIZE}px 0px`,
          transform: dir === -1 ? 'scaleX(-1)' : 'scaleX(1)',
        }}
      />
    </div>
  );
}
