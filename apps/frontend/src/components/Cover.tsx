import { useState, type CSSProperties, type ReactNode } from 'react';
import { coverDesign, fitTitle } from '../lib/covers';

interface Props {
  title: string;
  author: string;
  imageUrl?: string | null;
  style?: CSSProperties;
}

// One geometric figure per cover, drawn on a 100 x 60 area at the foot.
const FIGURES: ReactNode[] = [
  <circle key="sun" cx="68" cy="60" r="46" />,
  <path key="steps" d="M0 60V44h20V32h20V20h20V8h20V0h20v60z" />,
  <path
    key="bars"
    d="M8 8h10v52H8zM28 20h10v40H28zM48 0h10v60H48zM68 28h10v32H68zM88 12h12v48H88z"
  />,
  <path
    key="arcs"
    fillRule="evenodd"
    d="M0 60a50 50 0 0 1 100 0H84a34 34 0 0 0-68 0zM32 60a18 18 0 0 1 36 0z"
  />,
  <path key="peaks" d="M0 60 30 6l22 38L68 18l32 42z" />,
  <path key="quarters" d="M0 60V10a50 50 0 0 1 50 50zM50 60V10a50 50 0 0 1 50 50z" />,
];

export default function Cover({ title, author, imageUrl, style }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <span className="cover bg-surface" style={style}>
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      </span>
    );
  }

  const { ink, figure, flipped } = coverDesign(title, author);
  const fit = fitTitle(title);

  return (
    <span className="cover" style={{ ...style, backgroundColor: ink.paper, color: ink.text }}>
      <svg
        viewBox="0 0 100 60"
        aria-hidden="true"
        className="absolute bottom-0 left-0 w-full"
        style={{ fill: ink.figure, transform: flipped ? 'scaleX(-1)' : undefined }}
      >
        {FIGURES[figure]}
      </svg>
      <span className="absolute inset-x-[9%] top-[5%] block">
        <span
          className="block truncate font-semibold"
          style={{ fontSize: 'max(7.5cqw, 10px)', fontStretch: '88%' }}
        >
          {author}
        </span>
        <span
          className="block break-words font-extrabold"
          style={{
            fontSize: `${fit.size}cqw`,
            fontStretch: `${fit.stretch}%`,
            lineHeight: 0.98,
            letterSpacing: '-0.015em',
            marginTop: '3cqw',
          }}
        >
          {fit.text}
        </span>
      </span>
    </span>
  );
}
