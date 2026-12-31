import {
  Children,
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { User } from '@phosphor-icons/react';

export type AvatarSize = 20 | 24 | 32 | 40;
export type AvatarShape = 'circle' | 'square';
export type AvatarStatus = 'online' | 'away' | 'busy';
export type AvatarKind = 'person' | 'agent';

const AvatarGroupContext = createContext<{
  ring: boolean;
  surface: string;
  size: AvatarSize;
  shape: AvatarShape;
} | null>(null);

export interface AvatarProps {
  /** Who it is: the initials, the accessible name and the tint all derive from it. */
  name?: string;
  /** A picture URL. Initials stay underneath until it loads, and stay if it fails. */
  src?: string;
  size?: 20 | 24 | 32 | 40;
  /** Circle for people; a rounded square for workspaces, teams and agents. */
  shape?: 'circle' | 'square';
  /** A corner dot, appended to the accessible name rather than color alone. */
  status?: 'online' | 'away' | 'busy';
  /** Agents draw a pixel mark instead of a monogram. */
  kind?: 'person' | 'agent';
  /** Stable id for the tint. Pass an id so a rename keeps the same tone. */
  seed?: string;
  /** Agent mark cells fade in a diagonal wave while it works. */
  working?: boolean;
  /** Mark the avatar as decorative when the written name is next to it. */
  decorative?: boolean;
  /** Makes the avatar a button; keyboard activation matches pointer activation. */
  onClick?: () => void;
}

const SIZE_STYLE: Record<AvatarSize, CSSProperties> = {
  20: { width: 20, height: 20 },
  24: { width: 24, height: 24 },
  32: { width: 32, height: 32 },
  40: { width: 40, height: 40 },
};

const INITIALS_SIZE_CLASS: Record<AvatarSize, string> = {
  20: 'text-[length:var(--t-micro)]',
  24: 'text-[length:var(--t-micro)]',
  32: 'text-[length:var(--t-meta)]',
  40: 'text-[length:var(--t-small)]',
};

const DOT_SIZE_CLASS: Record<AvatarSize, string> = {
  20: 'h-[5px] w-[5px]',
  24: 'h-1.5 w-1.5',
  32: 'h-[7px] w-[7px]',
  40: 'h-2 w-2',
};

const DOT_RING_PX: Record<AvatarSize, number> = { 20: 1.5, 24: 1.5, 32: 2, 40: 2 };

const AVATAR_TONES = ['--viz-1', '--viz-2', '--viz-3', '--viz-4', '--viz-5'] as const;

const STATUS_COLOR: Record<AvatarStatus, string> = {
  online: 'var(--success)',
  away: 'var(--warning)',
  busy: 'var(--danger)',
};

const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'v', 'md']);

const EMOJI = /\p{Extended_Pictographic}/u;
const EMOJI_MODIFIER = /\p{Emoji_Modifier}/u;

function hashSeed(seed: string): number {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

function leadingEmoji(text: string): string | null {
  const glyphs = Array.from(text);
  const first = glyphs[0];
  if (!first) return null;
  if (!EMOJI.test(first)) return null;
  const second = glyphs[1];
  if (second && EMOJI_MODIFIER.test(second)) return first + second;
  return first;
}

function initialsFor(name: string): string {
  const cleaned = name.replace(/^[\s"'‘’“”([{]+/, '').trim();
  if (!cleaned) return '?';
  const emoji = leadingEmoji(cleaned);
  if (emoji) return emoji;
  const words = cleaned.split(/\s+/).filter(Boolean);
  const significant = words.filter((word, index) => {
    if (index === 0) return true;
    const bare = word.replace(/[^\p{L}]/gu, '').toLowerCase();
    return bare.length > 0 && !NAME_SUFFIXES.has(bare);
  });
  const first = significant[0];
  if (!first) return '?';
  const last = significant.length > 1 ? significant[significant.length - 1] : null;
  const head = Array.from(first)[0] ?? '';
  const tail = last ? (Array.from(last)[0] ?? '') : '';
  return `${head}${tail}`.toLocaleUpperCase() || '?';
}

function accessibleName(name: string, status: AvatarStatus | undefined): string {
  return status ? `${name}, ${status}` : name;
}

/**
 * A person, workspace or agent mark: initials on a soft tone, a pixel mark for
 * agents, a corner status dot and the ring that makes groups overlap cleanly.
 */
export function Avatar({
  name,
  src,
  size: sizeProp,
  shape: shapeProp,
  status,
  kind = 'person',
  seed,
  working = false,
  decorative = false,
  onClick,
}: AvatarProps) {
  const forcedState = useForcedState();
  const group = useContext(AvatarGroupContext);
  const size = group?.size ?? sizeProp ?? 32;
  const shape = group?.shape ?? shapeProp;
  const ring = group?.ring ?? false;
  const surface = group?.surface ?? 'var(--bg-panel)';
  const [pointerHovered, setPointerHovered] = useState(false);
  const picture = useRef<HTMLImageElement>(null);
  const [imageState, setImageState] = useState<'idle' | 'loaded' | 'failed'>('idle');

  // A cached image can finish before passive effects run. Read the new
  // element before paint so a completed load cannot be reset to the fallback.
  useLayoutEffect(() => {
    const node = picture.current;
    setImageState(node?.complete && node.naturalWidth > 0 ? 'loaded' : 'idle');
  }, [src]);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const isHovered = !isDisabled && (forcedState === 'hover' || pointerHovered);
  const resolvedShape: AvatarShape = shape ?? (kind === 'agent' ? 'square' : 'circle');
  const tone = AVATAR_TONES[hashSeed(seed ?? name ?? 'avatar') % AVATAR_TONES.length];
  const initials = name ? initialsFor(name) : null;
  const ringWidth = size >= 32 ? 2 : 1.5;
  const showImage = Boolean(src) && imageState !== 'failed';

  const rootStyle: CSSProperties = {
    ...SIZE_STYLE[size],
    // Mixing the identity tint toward the body ink keeps the tone recognisable
    // while lifting the monogram above the AA floor on its own soft fill, in
    // both themes (ink-1 is near-white in dark, graphite in light).
    color: initials ? `color-mix(in srgb, var(${tone}) 38%, var(--ink-1))` : 'var(--ink-3)',
    backgroundColor:
      resolvedShape === 'square' && kind === 'agent'
        ? 'var(--bg-media-raised)'
        : initials
          ? `color-mix(in srgb, var(${tone}) 18%, var(--bg-panel))`
          : 'var(--bg-track)',
    backgroundImage: kind === 'agent'
      ? 'radial-gradient(at 85% 0%, var(--accent-glow), transparent 78%)'
      : `linear-gradient(145deg, color-mix(in srgb, var(${tone}) 10%, transparent), transparent 80%)`,
    boxShadow: [
      `inset 0 0 0 1px color-mix(in srgb, var(--ink-1) ${initials || kind === 'agent' ? 12 : 16}%, transparent)`,
      isHovered ? `inset 0 0 0 1.5px var(--line-strong)` : null,
      ring ? `0 0 0 ${ringWidth}px ${surface}` : null,
    ]
      .filter(Boolean)
      .join(', '),
  };

  const content = (
    <>
      {showImage ? (
        <img
          ref={picture}
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={() => setImageState('loaded')}
          onError={() => setImageState('failed')}
          className={`absolute inset-0 h-full w-full rounded-[inherit] object-cover transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] ${
            imageState === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}

      {isLoading ? (
        <span
          aria-hidden="true"
          className="skeleton-sweep absolute inset-0 rounded-[inherit] bg-[var(--bg-track)]"
        />
      ) : kind === 'agent' ? (
        <span
          aria-hidden="true"
          className="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1px] p-[22%]"
          style={{ opacity: imageState === 'loaded' ? 0 : 1 }}
        >
          {(() => {
            // Mix the seed once. Hashing consecutive suffixes modulo 3 repeated whole columns.
            const hash = hashSeed(seed ?? name ?? 'agent');
            const bits = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 23;
            const pattern = bits | (1 << 4) | (1 << (hash & 3)) | (1 << (5 + ((hash >>> 2) & 3)));
            return Array.from({ length: 9 }, (_, cell) => {
              const lit = (pattern & (1 << cell)) !== 0;
              return (
                <span
                  key={cell}
                  className={`rounded-[1px] ${lit ? 'bg-[var(--accent-on-media)]' : ''} ${
                    working && lit ? 'skeleton-sweep' : ''
                  }`}
                  style={
                    working && lit
                      ? { animationDelay: `${(cell % 3) * 90 + Math.floor(cell / 3) * 60}ms` }
                      : undefined
                  }
                />
              );
            });
          })()}
        </span>
      ) : initials ? (
        <span
          aria-hidden="true"
          className={`relative font-semibold leading-none tracking-[-0.02em] ${INITIALS_SIZE_CLASS[size]} ${
            imageState === 'loaded' ? 'opacity-0' : 'opacity-100'
          } transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)]`}
        >
          {initials}
        </span>
      ) : imageState !== 'loaded' ? (
        <User
          size={Math.round(size * 0.44)}
          weight="regular"
          aria-hidden="true"
          className="relative text-[var(--ink-3)]"
        />
      ) : null}

      {status ? (
        <span
          aria-hidden="true"
          className={`grain-dot absolute -bottom-0 -right-0 ${DOT_SIZE_CLASS[size]}`}
          style={{
            backgroundColor: STATUS_COLOR[status],
            boxShadow: `0 0 0 ${DOT_RING_PX[size]}px ${surface}`,
          }}
        />
      ) : null}
    </>
  );

  const sharedProps = {
    'data-state': forcedState,
    'data-forced-state': forcedState === 'default' ? undefined : forcedState,
    'aria-busy': isLoading || undefined,
    'aria-disabled': isDisabled || undefined,
    title: name,
    className: `${onClick || forcedState === 'active' ? 'tactile-press' : ''} focus-ring relative inline-flex shrink-0 select-none items-center justify-center overflow-visible align-middle transition-[box-shadow,opacity,transform,filter] duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
      resolvedShape === 'circle' ? 'rounded-full' : 'rounded-[var(--r-sm)]'
    } ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)] grayscale' : ''} ${onClick ? 'cursor-pointer' : ''}`,
    style: rootStyle,
  };

  if (onClick) {
    return (
      <button
        type="button"
        {...sharedProps}
        aria-label={decorative ? undefined : name ? accessibleName(name, status) : undefined}
        aria-hidden={decorative || undefined}
        disabled={isDisabled}
        tabIndex={decorative ? -1 : undefined}
        onPointerEnter={() => setPointerHovered(true)}
        onPointerLeave={() => setPointerHovered(false)}
        onClick={() => {
          if (!isDisabled) onClick();
        }}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      {...sharedProps}
      role={name ? 'img' : undefined}
      aria-label={decorative ? undefined : name ? accessibleName(name, status) : undefined}
      aria-hidden={decorative || (!name && !status) || undefined}
    >
      {content}
    </span>
  );
}

export interface AvatarGroupProps {
  children: ReactNode;
  /** How many avatars show before the rest collapse into +N. */
  max?: number;
  /** How many there are in all, when only the first few are passed as children. */
  total?: number;
  size?: AvatarSize;
  shape?: AvatarShape;
  /** Accessible name for the group, for example "6 reviewers". */
  label: string;
  /** The background the group sits on, for the overlap ring. */
  surface?: string;
  className?: string;
}

/**
 * Overlapping avatars ending in +N. The ring is painted in the surface color so
 * the group reads as one stack on a panel, a stage or a media plate.
 */
export function AvatarGroup({
  children,
  max = 4,
  total,
  size = 32,
  shape = 'circle',
  label,
  surface = 'var(--bg-panel)',
  className = '',
}: AvatarGroupProps) {
  const forcedState = useForcedState();
  const items = Children.toArray(children);
  const visible = items.slice(0, max);
  const hidden = Math.max(0, (total ?? items.length) - visible.length);
  const ringWidth = size >= 32 ? 2 : 1.5;
  const tileStyle: CSSProperties = {
    ...SIZE_STYLE[size],
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--ink-2)',
    boxShadow: `0 0 0 ${ringWidth}px ${surface}, inset 0 0 0 1px var(--line)`,
  };

  return (
    <AvatarGroupContext.Provider value={{ ring: true, surface, size, shape }}>
      <div
        role="group"
        aria-label={label}
        data-state={forcedState}
        data-forced-state={forcedState === 'default' ? undefined : forcedState}
        className={`-space-x-1.5 inline-flex items-center ${className}`}
      >
        {visible}
        {hidden > 0 ? (
          <span
            aria-label={`${hidden} more`}
            data-state={forcedState}
            className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium tabular-nums ${
              size >= 32 ? 'text-[length:var(--t-meta)]' : 'text-[length:var(--t-micro)]'
            }`}
            style={tileStyle}
          >
            +{hidden > 99 ? 99 : hidden}
          </span>
        ) : null}
      </div>
    </AvatarGroupContext.Provider>
  );
}
