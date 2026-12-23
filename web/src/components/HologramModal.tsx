import React from 'react';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import type { HologramDef, HologramId, KGExtras } from '../types/xray';
import { BreathingSaddleLab } from './holograms/BreathingSaddleLab';
import { PhaseSpaceCloudLab } from './holograms/PhaseSpaceCloudLab';
import { WithdrawalCarriageLab } from './holograms/WithdrawalCarriageLab';

interface HologramModalProps {
  extras: KGExtras;
  activeHologramId: HologramId;
  activePreset?: string;
  focusedConceptId?: string;
  onSelectHologram: (id: HologramId) => void;
  onJumpToConcept: (conceptId: string) => void;
  onClose: () => void;
}

export const HologramModal: React.FC<HologramModalProps> = ({
  extras,
  activeHologramId,
  activePreset,
  focusedConceptId,
  onSelectHologram,
  onJumpToConcept,
  onClose,
}) => {
  const activeHolo: HologramDef =
    extras.holograms.find((h) => h.id === activeHologramId) ?? extras.holograms[0];

  if (!activeHolo) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Intuition Holograms"
      onClick={onClose}
    >
      <div className="modal-card hologram-modal" onClick={(e) => e.stopPropagation()}>
        <div className="holo-modal-header">
          <div className="holo-modal-title-row">
            <div className="holo-brand-badge">
              <Sparkles size={14} />
              Intuition Holograms
            </div>
            <div className="holo-tabs" role="tablist" aria-label="Choose intuition sculpture">
              {extras.holograms.map((h, idx) => (
                <button
                  key={h.id}
                  id={`holo-tab-${h.id}`}
                  type="button"
                  role="tab"
                  aria-selected={h.id === activeHolo.id}
                  className={`holo-tab ${h.id === activeHolo.id ? 'active' : ''}`}
                  onClick={() => onSelectHologram(h.id)}
                >
                  <span className="holo-tab-num">{idx + 1}</span>
                  {h.title}
                </button>
              ))}
            </div>
            <button
              id="close-hologram-modal-btn"
              type="button"
              className="icon-btn"
              aria-label="Close Holograms"
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>

          <div className="holo-meta-strip">
            <span className="holo-invariant-pill">
              <strong>Invariant:</strong> {activeHolo.invariant}
            </span>
            <span className="holo-diamond-pill">
              <strong>Cluster:</strong> {activeHolo.diamond}
            </span>
          </div>
        </div>

        <div className="holo-modal-body">
          {activeHolo.id === 'breathing_saddle' && (
            <BreathingSaddleLab initialPreset={activePreset} />
          )}
          {activeHolo.id === 'phase_space_cloud' && (
            <PhaseSpaceCloudLab initialPreset={activePreset} />
          )}
          {activeHolo.id === 'withdrawal_carriage' && (
            <WithdrawalCarriageLab initialPreset={activePreset} />
          )}
        </div>

        <div className="holo-concepts-footer">
          <span className="holo-footer-label">
            Attached Concepts ({activeHolo.conceptIds.length} nodes collapsed into this sculpture — click to inspect note):
          </span>
          <div className="holo-concept-chips">
            {activeHolo.conceptIds.map((cid) => {
              const info = extras.concepts[cid];
              if (!info) return null;
              const isFocused = focusedConceptId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  className={`holo-concept-chip ${isFocused ? 'focused' : ''}`}
                  onClick={() => onJumpToConcept(cid)}
                >
                  <span>{info.name}</span>
                  <ArrowUpRight size={11} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
