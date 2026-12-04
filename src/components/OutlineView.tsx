import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lightbulb } from 'lucide-react';
import { Branch, ThemeMode } from '../types';
import { getMasteryStyle } from '../utils/spacedRepetition';
import { AppLang, UI_TEXT } from '../utils/i18n';
import { MathText } from './MathText';

interface OutlineViewProps {
  branches: Branch[];
  selectedBranchId: string | null;
  theme: ThemeMode;
  lang?: AppLang;
  onSelectBranch: (branchId: string) => void;
}

export const OutlineView: React.FC<OutlineViewProps> = ({
  branches,
  selectedBranchId,
  theme,
  lang = 'vi',
  onSelectBranch,
}) => {
  const t = UI_TEXT[lang];
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggle = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="p-4 max-w-2xl mx-auto pb-24 md:pb-8 space-y-2.5">
      {branches.map((branch, idx) => {
        const style = getMasteryStyle(branch.mastery, theme, lang);
        const isSelected = branch.id === selectedBranchId;
        const isCollapsed = !!collapsed[branch.id];

        return (
          <div
            key={branch.id}
            onClick={() => onSelectBranch(branch.id)}
            className={`rounded-xl border p-3.5 transition-colors cursor-pointer bg-[var(--mp-card)] ${
              isSelected
                ? 'border-[var(--mp-accent)] ring-1 ring-[var(--mp-accent)]/30'
                : 'border-[var(--mp-border)] hover:border-[var(--mp-accent)]/60'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <button
                type="button"
                onClick={(e) => toggle(branch.id, e)}
                aria-label={isCollapsed ? t.expandNodeAria : t.collapseNodeAria}
                className="w-6 h-6 rounded flex items-center justify-center text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)] shrink-0 mt-0.5"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--mp-text)] leading-snug">
                    {idx + 1}. <MathText text={branch.name} />
                  </span>
                  <span
                    style={{ backgroundColor: style.badgeBg, color: style.text }}
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                  >
                    {branch.mastery}%
                  </span>
                </div>
                <p className="text-xs text-[var(--mp-muted)] mt-1 leading-relaxed">
                  <MathText text={branch.summary} />
                </p>

                {!isCollapsed && (
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--mp-border)] space-y-1.5">
                    {branch.keyPoints.map((kp, i) => (
                      <div key={i} className="text-xs text-[var(--mp-text)] flex items-start gap-1.5">
                        <span
                          style={{ backgroundColor: style.dot }}
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                        />
                        <span>
                          <MathText text={kp} />
                        </span>
                      </div>
                    ))}
                    {branch.tip && (
                      <div className="text-[11px] text-[var(--mp-warn)] flex items-start gap-1.5 pt-1">
                        <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <MathText text={branch.tip} />
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
