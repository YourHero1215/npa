import React, { useMemo, useState } from 'react';
import { Gift } from 'lucide-react';
import { GAME_MAP } from '../data/games';
import { GameId } from '../types/arcade';
import { getGameThumbnailDataUrl } from '../utils/thumbnailArt';

export const GameArtwork: React.FC<{ gameId: GameId }> = ({ gameId }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dataUrl = useMemo(() => getGameThumbnailDataUrl(gameId), [gameId]);
  const meta = GAME_MAP[gameId];

  if (imgFailed || !dataUrl) {
    return (
      <div className="w-full h-full bg-[#15294B] flex items-center justify-center text-[#F59E0B]">
        <Gift className="w-8 h-8" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={meta ? `${meta.title} preview scene` : 'Holiday arcade game preview'}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full object-cover"
    />
  );
};
