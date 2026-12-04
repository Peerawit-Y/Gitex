import { useEffect, useRef, useState } from 'react';

export type PetSpecies = 'cat' | 'dog' | 'fox';

interface GitPetProps {
  species: PetSpecies;
  trackY: number;
  maxX: number;
  latestCommitHash: string | null;
  latestIsMerge: boolean;
}

const PET_QUOTES: Record<PetSpecies, string[]> = {
  cat: ['Purr~ ♥', 'Meow! ✨', 'Clean commit!', 'Mrrp~ 🐾'],
  dog: ['Woof! ♥', 'Good code! 🦴', 'Bark! ✨', 'Happy tail! 🐾'],
  fox: ['Yip! ♥', 'Clever fix! ✨', 'Fluffy! 🦊', 'Nice git! 🐾'],
};

function PetSprite({ species }: { species: PetSpecies }) {
  if (species === 'dog') {
    return (
      <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        {/* Tail */}
        <path d="M5 18 Q1 12 4 9" stroke="#d97706" strokeWidth="3" fill="none" strokeLinecap="round" />
        {/* Body */}
        <rect x="6" y="14" width="16" height="10" rx="5" fill="#f59e0b" />
        {/* Legs */}
        <rect x="8" y="22" width="3" height="5" rx="1.5" fill="#b45309" />
        <rect x="17" y="22" width="3" height="5" rx="1.5" fill="#b45309" />
        {/* Head */}
        <circle cx="23" cy="13" r="7" fill="#fbbf24" />
        {/* Floppy ear */}
        <ellipse cx="19" cy="12" rx="2.5" ry="4.5" fill="#b45309" />
        {/* Eye & nose */}
        <circle cx="25.5" cy="11.5" r="1.3" fill="#1e293b" />
        <circle cx="29.5" cy="13.5" r="1.4" fill="#1e293b" />
      </svg>
    );
  }

  if (species === 'fox') {
    return (
      <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        {/* Fluffy tail */}
        <ellipse cx="5" cy="18" rx="4.5" ry="3" fill="#ea580c" />
        <circle cx="2.5" cy="17.5" r="1.8" fill="#fff7ed" />
        {/* Body */}
        <rect x="7" y="15" width="15" height="9" rx="4.5" fill="#f97316" />
        {/* Legs */}
        <rect x="9" y="22" width="2.8" height="5" rx="1.4" fill="#1e293b" />
        <rect x="17" y="22" width="2.8" height="5" rx="1.4" fill="#1e293b" />
        {/* Pointy ears */}
        <polygon points="18,8 20,2 23,8" fill="#ea580c" />
        <polygon points="23,8 26,2 28,8" fill="#ea580c" />
        {/* Head */}
        <circle cx="23" cy="13" r="6.5" fill="#fb923c" />
        {/* White cheek */}
        <ellipse cx="25.5" cy="15.5" rx="3.5" ry="2.5" fill="#fff7ed" />
        {/* Eye & nose */}
        <circle cx="25" cy="11.8" r="1.3" fill="#1e293b" />
        <circle cx="29.5" cy="13.5" r="1.3" fill="#1e293b" />
      </svg>
    );
  }

  // Default: Cat
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
      {/* Tail */}
      <path d="M6 18 Q2 10 6 7" stroke="#94a3b8" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      {/* Body */}
      <rect x="7" y="15" width="15" height="9" rx="4.5" fill="#cbd5e1" />
      {/* Legs */}
      <rect x="9" y="22" width="2.8" height="5" rx="1.4" fill="#94a3b8" />
      <rect x="17" y="22" width="2.8" height="5" rx="1.4" fill="#94a3b8" />
      {/* Pointy ears */}
      <polygon points="18,9 19.5,3 22.5,8" fill="#cbd5e1" />
      <polygon points="23,8 26,3 27.5,9" fill="#cbd5e1" />
      <polygon points="19.2,8 20,5 21.5,7.8" fill="#f472b6" />
      <polygon points="24,7.8 25.5,5 26.5,8" fill="#f472b6" />
      {/* Head */}
      <circle cx="23" cy="13.5" r="6.5" fill="#e2e8f0" />
      {/* Eyes & nose */}
      <circle cx="25" cy="12.5" r="1.3" fill="#0f172a" />
      <circle cx="28" cy="14" r="1" fill="#f472b6" />
    </svg>
  );
}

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
  const [mood, setMood] = useState<'walk' | 'jump' | 'nap'>('walk');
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

  // Gentle patrol walk along the main branch rail
  useEffect(() => {
    const interval = setInterval(() => {
      if (mood === 'jump') return;
      if (Math.random() < 0.08) {
        setMood((m) => (m === 'nap' ? 'walk' : 'nap'));
        return;
      }
      if (mood === 'nap') return;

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
    }, 450);

    return () => clearInterval(interval);
  }, [dir, mood, safeMaxX]);

  const handlePetClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMood('jump');
    const quotes = PET_QUOTES[species];
    showBubble(quotes[Math.floor(Math.random() * quotes.length)]);
    setTimeout(() => setMood('walk'), 900);
  };

  return (
    <div
      className={`gitex-pet gitex-pet-${mood}`}
      style={{
        left: x,
        top: trackY - 52,
      }}
      onClick={handlePetClick}
      title="Click to pet!"
    >
      {(bubble || mood === 'nap') && (
        <div className="gitex-pet-bubble">{bubble ?? 'zZz'}</div>
      )}
      <div
        className="gitex-pet-sprite"
        style={{ transform: dir === -1 ? 'scaleX(-1)' : 'scaleX(1)' }}
      >
        <PetSprite species={species} />
      </div>
    </div>
  );
}
