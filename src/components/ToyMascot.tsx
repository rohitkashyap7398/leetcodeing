import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Frown, Smile, Sparkles } from 'lucide-react';

export type ToyMood = 'idle' | 'running' | 'happy' | 'sad';

interface ToyMascotProps {
  mood: ToyMood;
  message?: string;
  compact?: boolean;
}

const DEFAULT_MESSAGES: Record<ToyMood, string> = {
  idle: 'Write code & Run!',
  running: 'Checking...',
  happy: 'Haha! Error! Look at my hand!',
  sad: 'Solved! Now I feel sad...',
};

const SOURCE_IMAGE_URL = '/assets/aistudio/image_3b7b02ae.png';

// Crop region covering ONLY the fox toy (excludes all poster text)
const CROP = {
  xFrac: 0.0,
  yFrac: 0.22,
  wFrac: 0.536,
  hFrac: 0.632,
};

interface ExtractedSprites {
  bodyUrl: string;
  armUrl: string;
}

let cachedSprites: ExtractedSprites | null = null;
let extractionPromise: Promise<ExtractedSprites> | null = null;

function getShoulderSeamX(origYFrac: number): number {
  if (origYFrac <= 0.595) {
    const t = Math.max(0, (origYFrac - 0.54) / (0.595 - 0.54));
    return 0.452 + t * (0.402 - 0.452);
  }
  const t = Math.min(1, (origYFrac - 0.595) / (0.648 - 0.595));
  return 0.402 + t * (0.434 - 0.402);
}

function isPointInRightArm(origXFrac: number, origYFrac: number): boolean {
  if (origYFrac < 0.538 || origYFrac > 0.648) return false;
  return origXFrac >= getShoulderSeamX(origYFrac);
}

function extractToySprites(): Promise<ExtractedSprites> {
  if (cachedSprites) return Promise.resolve(cachedSprites);
  if (extractionPromise) return extractionPromise;

  extractionPromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const sw = img.naturalWidth;
        const sh = img.naturalHeight;
        const sx = Math.round(CROP.xFrac * sw);
        const sy = Math.round(CROP.yFrac * sh);
        const cw = Math.round(CROP.wFrac * sw);
        const ch = Math.round(CROP.hFrac * sh);

        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = cw;
        baseCanvas.height = ch;
        const baseCtx = baseCanvas.getContext('2d');
        if (!baseCtx) throw new Error('Canvas unavailable');

        baseCtx.drawImage(img, sx, sy, cw, ch, 0, 0, cw, ch);
        const imgData = baseCtx.getImageData(0, 0, cw, ch);
        const data = imgData.data;

        // Pre-clear non-toy text margins ("ZUKI" top-right & "We've" mid-right)
        for (let y = 0; y < ch; y++) {
          const origYFrac = CROP.yFrac + (y / ch) * CROP.hFrac;
          for (let x = 0; x < cw; x++) {
            const origXFrac = CROP.xFrac + (x / cw) * CROP.wFrac;
            if (
              (origYFrac < 0.532 && origXFrac > 0.46) ||
              (origYFrac > 0.635 && origXFrac > 0.46)
            ) {
              data[(y * cw + x) * 4 + 3] = 0;
            }
          }
        }

        // Flood-fill light studio backdrop from outer perimeter
        const visited = new Uint8Array(cw * ch);
        const isBg = new Uint8Array(cw * ch);
        const queue = new Int32Array(cw * ch);
        let head = 0;
        let tail = 0;

        const isStudioBgPixel = (idx: number, y: number): boolean => {
          const p = idx * 4;
          if (data[p + 3] === 0) return true;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const minC = Math.min(r, g, b);
          const maxC = Math.max(r, g, b);
          const sat = maxC - minC;
          const origYFrac = CROP.yFrac + (y / ch) * CROP.hFrac;

          // Floor & drop shadow beneath paws
          if (origYFrac > 0.822 && minC > 95 && sat < 32) {
            return true;
          }
          // Bright studio white + faint warm cream backdrop
          return minC > 205 && sat < 45;
        };

        const pushSeed = (x: number, y: number) => {
          if (x < 0 || x >= cw || y < 0 || y >= ch) return;
          const idx = y * cw + x;
          if (visited[idx]) return;
          visited[idx] = 1;
          if (isStudioBgPixel(idx, y)) {
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < cw; x++) {
          pushSeed(x, 0);
          pushSeed(x, ch - 1);
        }
        for (let y = 0; y < ch; y++) {
          pushSeed(cw - 1, y);
          if (y < ch * 0.52 || y > ch * 0.88) {
            pushSeed(0, y);
          }
        }

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % cw;
          const y = (idx - x) / cw;
          if (x > 0) pushSeed(x - 1, y);
          if (x + 1 < cw) pushSeed(x + 1, y);
          if (y > 0) pushSeed(x, y - 1);
          if (y + 1 < ch) pushSeed(x, y + 1);
        }

        // Apply transparency + anti-alias feathering
        for (let i = 0; i < cw * ch; i++) {
          if (isBg[i]) {
            data[i * 4 + 3] = 0;
          }
        }

        for (let y = 1; y < ch - 1; y++) {
          for (let x = 1; x < cw - 1; x++) {
            const idx = y * cw + x;
            if (isBg[idx]) continue;
            const p = idx * 4;
            const minC = Math.min(data[p], data[p + 1], data[p + 2]);
            const sat = Math.max(data[p], data[p + 1], data[p + 2]) - minC;
            if (minC > 160 && sat < 42) {
              const adjBg =
                isBg[idx - 1] + isBg[idx + 1] + isBg[idx - cw] + isBg[idx + cw];
              if (adjBg > 0) {
                data[p + 3] = Math.max(0, Math.round(data[p + 3] * (1 - adjBg * 0.24)));
              }
            }
          }
        }

        // Split cleanly into body canvas and raised right-arm canvas with soft shoulder overlap
        const bodyData = new ImageData(new Uint8ClampedArray(data), cw, ch);
        const armData = new ImageData(cw, ch);

        for (let y = 0; y < ch; y++) {
          const origYFrac = CROP.yFrac + (y / ch) * CROP.hFrac;
          const seamX = getShoulderSeamX(origYFrac);
          for (let x = 0; x < cw; x++) {
            const origXFrac = CROP.xFrac + (x / cw) * CROP.wFrac;
            const p = (y * cw + x) * 4;
            if (isPointInRightArm(origXFrac, origYFrac)) {
              const dist = origXFrac - seamX;
              const armBlend = Math.min(1, dist / 0.014);
              armData.data[p] = data[p];
              armData.data[p + 1] = data[p + 1];
              armData.data[p + 2] = data[p + 2];
              armData.data[p + 3] = Math.round(data[p + 3] * armBlend);
              // Keep rounded inner shoulder on base body, erase outer arm
              if (origXFrac > seamX + 0.012) {
                bodyData.data[p + 3] = 0;
              }
            }
          }
        }

        baseCtx.putImageData(bodyData, 0, 0);
        const bodyUrl = baseCanvas.toDataURL('image/png');

        const armCanvas = document.createElement('canvas');
        armCanvas.width = cw;
        armCanvas.height = ch;
        const armCtx = armCanvas.getContext('2d');
        if (!armCtx) throw new Error('Canvas unavailable');
        armCtx.putImageData(armData, 0, 0);
        const armUrl = armCanvas.toDataURL('image/png');

        cachedSprites = { bodyUrl, armUrl };
        resolve(cachedSprites);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load toy image'));
    img.src = SOURCE_IMAGE_URL;
  });

  return extractionPromise;
}

const HAPPY_CONFETTI = [
  { id: 'c1', x: '16%', delay: 0, color: '#fb923c', size: 5, drift: -8 },
  { id: 'c2', x: '32%', delay: 0.22, color: '#fbbf24', size: 6, drift: 7 },
  { id: 'c3', x: '72%', delay: 0.12, color: '#34d399', size: 5, drift: -7 },
  { id: 'c4', x: '84%', delay: 0.34, color: '#38bdf8', size: 6, drift: 8 },
  { id: 'c5', x: '24%', delay: 0.52, color: '#f472b6', size: 5, drift: 5 },
  { id: 'c6', x: '78%', delay: 0.42, color: '#fde047', size: 5, drift: -5 },
];

export function ToyMascot({ mood, message, compact = false }: ToyMascotProps) {
  const [sprites, setSprites] = useState<ExtractedSprites | null>(cachedSprites);

  useEffect(() => {
    let active = true;
    if (!cachedSprites) {
      extractToySprites()
        .then((res) => {
          if (active) setSprites(res);
        })
        .catch(() => {
          // Safe fallback handled in JSX
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const displayMessage = message || DEFAULT_MESSAGES[mood];

  const glowClass =
    mood === 'happy'
      ? 'bg-orange-400/35'
      : mood === 'sad'
      ? 'bg-sky-400/20'
      : mood === 'running'
      ? 'bg-amber-400/25'
      : 'bg-orange-400/15';

  const imgFilterClass =
    mood === 'happy'
      ? 'brightness-110 saturate-125'
      : mood === 'sad'
      ? 'brightness-85 saturate-75 grayscale-[18%]'
      : 'brightness-100';

  const bodyAnimate =
    mood === 'happy'
      ? {
          y: [0, -10, 1, -8, 0],
          rotate: [0, 3, -3, 2, 0],
          scaleX: [1, 0.97, 1.04, 0.98, 1],
          scaleY: [1, 1.06, 0.95, 1.05, 1],
        }
      : mood === 'sad'
      ? {
          y: [0, 5, 4],
          rotate: [-1.5, -4, -3],
          scale: [1, 0.96, 0.96],
        }
      : mood === 'running'
      ? {
          y: [0, -3, 0],
          rotate: [0, 1.5, -1.5, 0],
          scale: [1, 1.02, 1],
        }
      : {
          y: [0, -2.5, 0],
          rotate: 0,
          scale: 1,
        };

  const armAnimate =
    mood === 'happy'
      ? {
          rotate: [-6, -24, 6, -26, -6],
          scale: [1, 1.08, 1.02, 1.08, 1],
          x: [0, 2, 0, 2, 0],
        }
      : mood === 'sad'
      ? {
          rotate: [18, 26, 22],
          y: [1, 3, 2],
          scale: 0.97,
        }
      : mood === 'running'
      ? {
          rotate: [-4, -14, 2, -14, -4],
          scale: 1.02,
        }
      : {
          rotate: [0, -10, 4, -10, 0],
          scale: 1,
        };

  return (
    <div className="flex flex-col items-center text-center select-none">
      {/* Card-free floating toy */}
      <div
        className={`relative mx-auto w-full ${
          compact ? 'max-w-[120px]' : 'max-w-[162px]'
        } aspect-[414/646]`}
      >
        <motion.div
          aria-hidden="true"
          animate={
            mood === 'happy'
              ? { scale: [1, 1.16, 1], opacity: [0.5, 0.85, 0.5] }
              : { scale: 1, opacity: 0.45 }
          }
          transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
          className={`absolute inset-4 rounded-full blur-2xl pointer-events-none ${glowClass}`}
        />

        {/* Happy celebration confetti when error occurs */}
        {mood === 'happy' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-visible z-20"
          >
            {HAPPY_CONFETTI.map((item) => (
              <motion.span
                key={item.id}
                initial={{ y: 95, x: 0, opacity: 0, rotate: 0 }}
                animate={{
                  y: [90, 4],
                  x: [0, item.drift],
                  opacity: [0, 1, 1, 0],
                  rotate: [0, 180, 320],
                }}
                transition={{
                  duration: 1.5,
                  delay: item.delay,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                style={{
                  left: item.x,
                  width: item.size,
                  height: item.size,
                  backgroundColor: item.color,
                }}
                className="absolute rounded-xs shadow-xs"
              />
            ))}
          </div>
        )}

        <motion.div
          key={`body-${mood}`}
          animate={bodyAnimate}
          transition={{
            duration: mood === 'happy' ? 0.85 : mood === 'sad' ? 0.65 : 2.6,
            repeat: mood === 'sad' ? 0 : Infinity,
            ease: 'easeInOut',
          }}
          className="relative w-full h-full"
        >
          {sprites ? (
            <>
              <img
                src={sprites.bodyUrl}
                alt={`Toy buddy looking ${mood}`}
                className={`w-full h-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.48)] transition-all duration-300 ${imgFilterClass}`}
              />

              {/* Sad visor face overlay covering happy ^ ^ eyes completely when solved */}
              {mood === 'sad' && (
                <svg
                  viewBox="0 0 220 130"
                  aria-hidden="true"
                  className="absolute pointer-events-none"
                  style={{
                    left: '27%',
                    top: '31%',
                    width: '56%',
                    height: '20%',
                  }}
                >
                  <defs>
                    <filter id="visorMaskBlur">
                      <feGaussianBlur stdDeviation="3.5" />
                    </filter>
                  </defs>
                  {/* Wide dark glossy visor mask covering both original glowing eyes */}
                  <ellipse
                    cx="110"
                    cy="66"
                    rx="96"
                    ry="52"
                    fill="#100b09"
                    filter="url(#visorMaskBlur)"
                  />
                  {/* Sad drooping glowing orange eyes */}
                  <path
                    d="M 30 56 Q 52 72 74 58"
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 140 52 Q 164 66 186 48"
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  {/* Tiny glowing nose dot */}
                  <ellipse cx="109" cy="80" rx="8" ry="5" fill="#fb923c" />
                  {/* Small sad frown */}
                  <path
                    d="M 94 104 Q 109 91 124 104"
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  {/* Animated glistening blue teardrops */}
                  <motion.path
                    d="M 44 74 Q 38 86 44 94 Q 50 86 44 74 Z"
                    fill="#60a5fa"
                    animate={{ y: [0, 12, 16], opacity: [0.3, 1, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                  <motion.path
                    d="M 172 68 Q 166 80 172 88 Q 178 80 172 68 Z"
                    fill="#60a5fa"
                    animate={{ y: [0, 12, 16], opacity: [0.3, 1, 0] }}
                    transition={{ duration: 1.5, delay: 0.65, repeat: Infinity }}
                  />
                </svg>
              )}

              {/* Articulated raising/waving hand pointing toward user */}
              <motion.img
                key={`arm-${mood}`}
                src={sprites.armUrl}
                alt=""
                aria-hidden="true"
                animate={armAnimate}
                transition={{
                  duration: mood === 'happy' ? 0.65 : mood === 'sad' ? 0.7 : 2.0,
                  repeat: mood === 'sad' ? 0 : Infinity,
                  ease: 'easeInOut',
                }}
                style={{
                  transformOrigin: '76.5% 59.3%',
                }}
                className={`absolute inset-0 w-full h-full object-contain pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.4)] transition-all duration-300 ${imgFilterClass}`}
              />
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-8 h-8 rounded-full border-2 border-orange-400/40 border-t-orange-400 animate-spin" />
            </div>
          )}
        </motion.div>

        {/* Compact mood icon near top-right */}
        {mood === 'happy' && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 0.75, repeat: Infinity }}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-orange-500 text-white inline-flex items-center justify-center shadow-md z-20"
            >
              <Smile className="w-3.5 h-3.5" />
            </motion.span>
            <motion.span
              aria-hidden="true"
              animate={{
                opacity: [0.5, 1, 0.5],
                scale: [0.9, 1.2, 0.95],
                rotate: [0, 12, -10, 0],
              }}
              transition={{ duration: 1.1, repeat: Infinity }}
              className="absolute top-1 left-1 text-amber-300 pointer-events-none z-20"
            >
              <Sparkles className="w-4 h-4" />
            </motion.span>
          </>
        )}
        {mood === 'sad' && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-sky-600 text-white inline-flex items-center justify-center shadow-md z-20"
          >
            <Frown className="w-3.5 h-3.5" />
          </span>
        )}
      </div>

      {/* Minimal transparent caption beneath feet */}
      <div className="mt-1 px-1">
        <span
          className={`text-[10px] font-semibold uppercase tracking-wide ${
            mood === 'happy'
              ? 'text-orange-600 dark:text-orange-400'
              : mood === 'sad'
              ? 'text-sky-700 dark:text-sky-400'
              : mood === 'running'
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {mood === 'happy'
            ? 'Happy!'
            : mood === 'sad'
            ? 'Sad'
            : mood === 'running'
            ? 'Checking'
            : 'Code Buddy'}
        </span>
        <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-tight mt-0.5 max-w-[200px]">
          {displayMessage}
        </p>
      </div>
    </div>
  );
}
