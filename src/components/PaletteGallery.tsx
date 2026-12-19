import React from 'react';
import { GalleryEntry } from '../shared/types';
import { isLightHex } from '../shared/palette';

interface PaletteGalleryProps {
  entries: GalleryEntry[];
}

export const PaletteGallery: React.FC<PaletteGalleryProps> = ({ entries }) => {
  if (!entries.length) return null;

  return (
    <div className="gallery-section" data-testid="palette-gallery">
      <h3 className="section-label">Match Palette Gallery</h3>
      <div className="gallery-grid">
        {entries.map((item) => {
          const light = isLightHex(item.targetHex);
          return (
            <div key={`${item.roundNumber}-${item.targetCoord}`} className="pantone-card">
              <div
                className="pantone-chip"
                style={{
                  backgroundColor: item.targetHex,
                  color: light ? '#1F2421' : '#FFFFFF',
                }}
              >
                <span className="pantone-round">R{item.roundNumber}</span>
                <span className="pantone-coord">{item.targetCoord}</span>
              </div>
              <div className="pantone-meta">
                <div className="pantone-clues">
                  <strong>“{item.clue1}”</strong>
                  {item.clue2 ? <span className="pantone-clue2">→ “{item.clue2}”</span> : null}
                </div>
                <div className="pantone-sub">
                  by {item.giverName}
                  {item.promptTag ? ` · ${item.promptTag}` : ''}
                </div>
                {item.studioNote ? <div className="pantone-note">{item.studioNote}</div> : null}
                {item.bestGuesser ? (
                  <div className="pantone-best">
                    Top eye: <strong>{item.bestGuesser}</strong> (+{item.bestPoints})
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
