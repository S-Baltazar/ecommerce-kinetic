/*
 * From Uiverse.io by solowzrd - https://uiverse.io/solowzrd/wet-lionfish-63
 * MIT License, Copyright (c) solowzrd (solowzrd✨)
 */

import "./NeoTokyoGrid.css";

const KATAKANA_SEQUENCE = [
  "ア", "イ", "ウ", "エ", "オ", "カ", "キ", "ク", "ケ", "コ",
  "サ", "シ", "ス", "セ", "ソ", "タ", "チ", "ツ", "テ", "ト",
  "ナ", "ニ", "ヌ", "ネ", "ノ", "ハ", "ヒ", "フ", "ヘ", "ホ",
  "マ", "ミ", "ム", "メ", "モ", "ヤ", "ユ", "ヨ", "ラ", "リ",
  "ル", "レ", "ロ", "ワ", "ヲ", "ン", "ガ", "ギ", "グ", "ゲ",
  "ゴ", "ザ", "ジ", "ズ", "ゼ", "ゾ", "ダ", "ヂ", "ヅ", "デ",
  "ド", "バ", "ビ", "ブ", "ベ", "ボ", "パ", "ピ", "プ", "ペ",
  "ポ", "ツ", "シ",
];

const GLYPHS = Array.from({ length: 3 }, () => KATAKANA_SEQUENCE).flat();

interface NeoTokyoGridProps {
  className?: string;
}

export function NeoTokyoGrid({ className = "" }: NeoTokyoGridProps) {
  return (
    <div
      aria-hidden="true"
      className={`neo-tokyo-grid pointer-events-none ${className}`}
    >
      {GLYPHS.map((char, index) => (
        <span key={index}>{char}</span>
      ))}
    </div>
  );
}
