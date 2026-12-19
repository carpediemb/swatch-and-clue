import React from 'react';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="htp-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="htp-title">How to Play Swatch &amp; Clue</h2>
          <button type="button" className="icon-btn" aria-label="Close rules" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="htp-steps">
          <div className="htp-step">
            <span className="htp-num">1</span>
            <div>
              <strong>Give a 1-Word Clue</strong>
              <p>
                The Cue Giver secretly picks 1 of 4 paint swatches and gives a single evocative word like{' '}
                <em>“Matcha”</em> or <em>“Denim”</em>—avoiding basic color words like <em>green</em> or <em>dark</em>.
              </p>
            </div>
          </div>

          <div className="htp-step">
            <span className="htp-num">2</span>
            <div>
              <strong>Pin, Refine &amp; Lock Pin 2</strong>
              <p>
                Everyone taps the board, fine-tunes in the <strong>3×3 Precision Loupe</strong>, and locks{' '}
                <strong>Pin 1</strong>. After Pin 1 reveals, the Cue Giver offers a 1–2 word refinement (like{' '}
                <em>“Oat latte”</em>) and everyone places <strong>Pin 2</strong> on a different square.
              </p>
            </div>
          </div>

          <div className="htp-step">
            <span className="htp-num">3</span>
            <div>
              <strong>Drop the 3×3 Scoring Frame</strong>
              <p>
                The golden frame centers on the secret swatch. Both of your pins score independently—and the Cue Giver
                scores based on the share of table pins landed inside the 3×3 frame!
              </p>
            </div>
          </div>
        </div>

        <div className="htp-scoring-legend">
          <div className="score-pill score-pill--3">
            <strong>3 pts</strong> Exact Swatch
          </div>
          <div className="score-pill score-pill--2">
            <strong>2 pts</strong> Inside 3×3 Frame
          </div>
          <div className="score-pill score-pill--1">
            <strong>1 pt</strong> Touching Frame
          </div>
          <div className="score-pill score-pill--g">
            <strong>0–4 pts</strong> Cue Giver (frame share)
          </div>
        </div>

        <button type="button" className="btn btn--primary btn--full" onClick={onClose}>
          Got it — Let’s Play!
        </button>
      </div>
    </div>
  );
};
