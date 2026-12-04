import React, { useCallback, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  Position,
  Handle,
  NodeProps,
  ReactFlowInstance,
} from '@xyflow/react';
import dagre from 'dagre';
import { Maximize2, Printer, ArrowRightLeft, ArrowUpDown, Layers, ImageDown } from 'lucide-react';
import { Branch, StudyDeck, ThemeMode } from '../types';
import { getMasteryStyle } from '../utils/spacedRepetition';
import { exportMindmapToPng } from '../utils/exporters';
import { AppLang, UI_TEXT } from '../utils/i18n';
import { MathText } from './MathText';

interface MindMapFlowProps {
  deck: StudyDeck;
  selectedBranchId: string | null;
  theme: ThemeMode;
  lang?: AppLang;
  onSelectBranch: (branchId: string) => void;
}

type LayoutDirection = 'LR' | 'TB';

type MindNodeData =
  | {
      kind: 'root';
      title: string;
      subject: string;
      branchCount: number;
      avgMastery: number;
      direction: LayoutDirection;
      theme: ThemeMode;
      lang: AppLang;
    }
  | {
      kind: 'branch';
      branch: Branch;
      isSelected: boolean;
      direction: LayoutDirection;
      theme: ThemeMode;
      lang: AppLang;
    }
  | {
      kind: 'keypoint';
      text: string;
      branchColor: string;
      direction: LayoutDirection;
      theme: ThemeMode;
    };

type CustomFlowNode = Node<MindNodeData>;

const StudyFlowNode: React.FC<NodeProps<CustomFlowNode>> = ({ data }) => {
  const isLR = data.direction === 'LR';
  const targetPos = isLR ? Position.Left : Position.Top;
  const sourcePos = isLR ? Position.Right : Position.Bottom;

  if (data.kind === 'root') {
    const t = UI_TEXT[data.lang];
    const rootBg = data.theme === 'dark' ? '#245843' : '#226b4f';
    return (
      <div
        style={{ backgroundColor: rootBg }}
        className="w-[240px] px-4 py-3 rounded-2xl text-white shadow-md border border-white/15 select-none"
      >
        <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
          {data.subject} • {data.branchCount} {t.branchesUnit}
        </div>
        <div className="font-bold text-sm leading-snug mt-0.5 line-clamp-2">
          <MathText text={data.title} />
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-white/90">
          <div className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden">
            <div
              style={{ width: `${data.avgMastery}%` }}
              className="h-full bg-white rounded-full"
            />
          </div>
          <span className="font-bold">{data.avgMastery}%</span>
        </div>
        <Handle
          type="source"
          position={sourcePos}
          className="!w-2.5 !h-2.5 !bg-white !border-[#226b4f]"
        />
      </div>
    );
  }

  if (data.kind === 'keypoint') {
    return (
      <div
        style={{ borderLeftColor: data.branchColor }}
        className="w-[225px] px-3 py-2 rounded-xl border border-[var(--mp-border)] border-l-4 bg-[var(--mp-card)] text-xs text-[var(--mp-text)] shadow-xs select-none leading-snug"
      >
        <Handle
          type="target"
          position={targetPos}
          className="!w-2 !h-2 !bg-[var(--mp-muted)] !border-white"
        />
        <div className="line-clamp-3">
          <MathText text={data.text} />
        </div>
      </div>
    );
  }

  const { branch, isSelected, theme, lang } = data;
  const t = UI_TEXT[lang];
  const style = getMasteryStyle(branch.mastery, theme, lang);

  return (
    <div
      style={{
        backgroundColor: style.bg,
        borderColor: isSelected ? 'var(--mp-accent)' : style.border,
      }}
      className={`w-[250px] px-3.5 py-2.5 rounded-xl border-2 transition-all cursor-pointer select-none shadow-xs ${
        isSelected ? 'ring-2 ring-[var(--mp-accent)]/35 shadow-md' : 'hover:shadow-sm'
      }`}
    >
      <Handle
        type="target"
        position={targetPos}
        className="!w-2 !h-2 !bg-[var(--mp-muted)] !border-white"
      />
      <div className="flex items-start justify-between gap-2">
        <div className="font-bold text-xs sm:text-sm leading-snug text-[var(--mp-text)] line-clamp-2">
          <MathText text={branch.name} />
        </div>
        <span
          style={{ backgroundColor: style.badgeBg, color: style.text }}
          className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
        >
          {branch.mastery}%
        </span>
      </div>
      <p className="text-[11px] text-[var(--mp-muted)] mt-1 line-clamp-2 leading-relaxed">
        <MathText text={branch.summary} />
      </p>
      <div className="mt-2 flex items-center justify-between text-[10px]">
        <span style={{ color: style.text }} className="font-semibold flex items-center gap-1">
          <span
            style={{ backgroundColor: style.dot }}
            className="w-2 h-2 rounded-full inline-block"
          />
          {style.label}
        </span>
        <span className="text-[var(--mp-muted)]">
          {branch.keyPoints.length} {t.keyPointsUnit}
        </span>
      </div>
      <Handle
        type="source"
        position={sourcePos}
        className="!w-2 !h-2 !bg-[var(--mp-muted)] !border-white"
      />
    </div>
  );
};

const nodeTypes = {
  studyNode: StudyFlowNode,
};

function buildDagreLayout(
  deck: StudyDeck,
  selectedBranchId: string | null,
  direction: LayoutDirection,
  showKeyPoints: boolean,
  theme: ThemeMode,
  lang: AppLang
): { nodes: CustomFlowNode[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: direction === 'LR' ? 28 : 34,
    ranksep: direction === 'LR' ? 72 : 68,
  });

  const avgMastery =
    deck.branches.length > 0
      ? Math.round(
          deck.branches.reduce((acc, b) => acc + b.mastery, 0) / deck.branches.length
        )
      : 0;

  const rawItems: { id: string; width: number; height: number; data: MindNodeData }[] = [
    {
      id: 'root',
      width: 240,
      height: 92,
      data: {
        kind: 'root',
        title: deck.title,
        subject: deck.subject,
        branchCount: deck.branches.length,
        avgMastery,
        direction,
        theme,
        lang,
      },
    },
  ];

  const edgeColor = theme === 'dark' ? '#49584F' : '#C9BFA9';
  const edges: Edge[] = [];

  deck.branches.forEach((branch) => {
    const bStyle = getMasteryStyle(branch.mastery, theme, lang);
    rawItems.push({
      id: branch.id,
      width: 250,
      height: 112,
      data: {
        kind: 'branch',
        branch,
        isSelected: branch.id === selectedBranchId,
        direction,
        theme,
        lang,
      },
    });
    edges.push({
      id: `e-root-${branch.id}`,
      source: 'root',
      target: branch.id,
      type: 'smoothstep',
      style: { stroke: edgeColor, strokeWidth: 1.75 },
    });

    if (showKeyPoints) {
      branch.keyPoints.slice(0, 3).forEach((kp, kpIdx) => {
        const kpId = `${branch.id}-kp-${kpIdx}`;
        rawItems.push({
          id: kpId,
          width: 225,
          height: 66,
          data: {
            kind: 'keypoint',
            text: kp,
            branchColor: bStyle.dot,
            direction,
            theme,
          },
        });
        edges.push({
          id: `e-${branch.id}-${kpId}`,
          source: branch.id,
          target: kpId,
          type: 'smoothstep',
          style: { stroke: edgeColor, strokeWidth: 1.4 },
        });
      });
    }
  });

  rawItems.forEach((item) => {
    g.setNode(item.id, { width: item.width, height: item.height });
  });
  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  const nodes: CustomFlowNode[] = rawItems.map((item) => {
    const pos = g.node(item.id);
    return {
      id: item.id,
      type: 'studyNode',
      position: {
        x: (pos?.x ?? 0) - item.width / 2,
        y: (pos?.y ?? 0) - item.height / 2,
      },
      data: item.data,
    };
  });

  return { nodes, edges };
}

export const MindMapFlow: React.FC<MindMapFlowProps> = ({
  deck,
  selectedBranchId,
  theme,
  lang = 'vi',
  onSelectBranch,
}) => {
  const t = UI_TEXT[lang];
  const [direction, setDirection] = useState<LayoutDirection>('LR');
  const [showKeyPoints, setShowKeyPoints] = useState<boolean>(false);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance<CustomFlowNode, Edge> | null>(
    null
  );

  const layout = useMemo(
    () => buildDagreLayout(deck, selectedBranchId, direction, showKeyPoints, theme, lang),
    [deck, selectedBranchId, direction, showKeyPoints, theme, lang]
  );

  const handleFitView = useCallback(() => {
    rfInstance?.fitView({ padding: 0.2, duration: 300 });
  }, [rfInstance]);

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="w-full h-full relative bg-[var(--mp-bg)] flex flex-col">
      {/* Floating Toolbar */}
      <div className="print:hidden px-3 py-2 border-b border-[var(--mp-border)] bg-[var(--mp-card)]/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--mp-muted)]">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]" />
            {t.needReview}
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
            {t.learning}
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />
            {t.solid}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowKeyPoints((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors ${
              showKeyPoints
                ? 'bg-[var(--mp-accent-soft)] border-[var(--mp-accent)]/40 text-[var(--mp-accent)]'
                : 'bg-[var(--mp-bg)] border-[var(--mp-border)] text-[var(--mp-text)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{showKeyPoints ? t.hideSub : t.showSub}</span>
          </button>

          <button
            type="button"
            onClick={() => setDirection((d) => (d === 'LR' ? 'TB' : 'LR'))}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-[11px] font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center gap-1"
            title={t.toggleDirectionTitle}
          >
            {direction === 'LR' ? (
              <>
                <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                <span className="hidden sm:inline">{t.horizontal}</span>
              </>
            ) : (
              <>
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                <span className="hidden sm:inline">{t.vertical}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleFitView}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-[11px] font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center gap-1"
            title={t.fitViewTitle}
          >
            <Maximize2 className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
            <span className="hidden sm:inline">{t.fitViewLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => exportMindmapToPng(deck, theme)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-[var(--mp-text)] text-[11px] font-semibold hover:bg-[var(--mp-subtle)] flex items-center gap-1"
          >
            <ImageDown className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
            <span>{t.exportPng}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-[11px] font-semibold hover:bg-[var(--mp-accent-hover)] flex items-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Interactive Canvas */}
      <div className="flex-1 min-h-0 print:hidden">
        <ReactFlow
          nodes={layout.nodes}
          edges={layout.edges}
          nodeTypes={nodeTypes}
          onInit={setRfInstance}
          onNodeClick={(_, node) => {
            if (node.data.kind === 'branch') {
              onSelectBranch(node.data.branch.id);
            } else if (node.data.kind === 'keypoint') {
              const branchId = node.id.split('-kp-')[0];
              if (branchId) onSelectBranch(branchId);
            }
          }}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          minZoom={0.3}
          maxZoom={1.7}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            color={theme === 'dark' ? '#2A342E' : '#DFD5C0'}
            gap={20}
            size={1}
          />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Clean Printable MindMap Summary Sheet (visible only during window.print()) */}
      <div className="hidden print:block p-6 bg-white text-black space-y-4">
        <div className="border-b pb-3">
          <div className="text-xs uppercase font-semibold text-gray-600">
            MindPath AI • {deck.subject}
          </div>
          <h1 className="text-xl font-bold mt-1">{deck.title}</h1>
          <div className="text-xs text-gray-600 mt-1">
            {t.printTargetDate}: {deck.examDate} • {t.printTotalBranches} {deck.branches.length} {t.printBranchesSuffix}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {deck.branches.map((b, i) => (
            <div key={b.id} className="border rounded-lg p-3 space-y-1.5 break-inside-avoid">
              <div className="font-bold text-sm">
                {i + 1}. {b.name} ({b.mastery}%)
              </div>
              <p className="text-xs text-gray-700">
                <MathText text={b.summary} />
              </p>
              <ul className="list-disc pl-4 text-xs space-y-0.5">
                {b.keyPoints.map((kp, idx) => (
                  <li key={idx}>
                    <MathText text={kp} />
                  </li>
                ))}
              </ul>
              {b.tip && (
                <div className="text-[11px] italic text-gray-700 pt-1">
                  {t.printTipPrefix} <MathText text={b.tip} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
