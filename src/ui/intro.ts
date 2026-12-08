/** Stage 31: the one startup window. Everything the player is told about what this game is, and the cautions about saving, lives here and nowhere else -- the in-game tabs carry none of it.
 *  Stage 44 (1): the window is a few SHORT cards instead of one long page -- 「スキップしてスタート」/「進む」 on the first, 「戻る」/「進む」 in between, 「戻る」/「スタート」 on the last.
 *  Skipping only closes the explanation: the setup that follows (terrain, era and policy, seats, 国道1号, the final check) is the same either way, so no choice is skipped. */
export const INTRO_SECTIONS: { title: string; lines: string[] }[] = [
  { title: "この世界について", lines: [
    "このゲームの舞台は「架空の世界線の日本」です。実在の日本をもとにしていますが、史実の再現ではありません。",
    "府県は50府県を採用しています(東京は東京府、北海道は3県、樺太県を加えています)。区分や名称はゲーム内の設定です。"] },
  { title: "表示の約束", lines: [
    "【史実】は実際の歴史、【架空】はこの世界線だけの出来事、【予測モデル】は2027年以降の確率的な想定です。",
    "路線帳・人口・予算・事業者名は実在のものではありません。"] },
  { title: "始め方", lines: [
    "地形 → 元号と方針 → 首都・副首都・皇居 → 国道1号 → 最終確認 → 開通の儀、の順に決めます。どの段階でも「戻る」で前に戻れます。",
    "開通の儀のあとは時間が進み、道路・鉄道・港・空港が育ちます。10年ごとの介入や改元・遷都のときは時間が止まります。"] },
  { title: "セーブについて", lines: [
    "進行は自動で保存され、①〜⑤の手動セーブとは別に、50年ごと(2000年〜)と遷都イベントの直後に自動セーブポイントが作られます。",
    "自動セーブポイントは、今の世界の履歴だけが一覧に出ます。1つの世界につき最大8件(48MB)で、古いものから消えます。別の世界は最大4つまで残ります。"] },
  { title: "保存の注意", lines: [
    "保存先はこの端末のブラウザの中です。ブラウザのデータを消す、プライベートモードで使う、端末の空きが足りない場合は保存できないことがあります。大事なデータはJSONエクスポートでも残してください。",
    "放置して長時間たった場合、復帰時に計算できる分には上限があり、超えた分は省略されます(画面上部に実際の経過時間で表示されます)。"] },
];
export function showIntro(host: HTMLElement, onClose: () => void) {
  const wrap = document.createElement("div"); wrap.id = "intro-modal"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true"); wrap.setAttribute("aria-labelledby", "intro-title");
  const box = document.createElement("div"); box.className = "intro-box";
  const h1 = document.createElement("h2"); h1.id = "intro-title"; h1.textContent = "酷道・腐道・未成線"; box.append(h1);
  const count = document.createElement("div"); count.id = "intro-count"; count.className = "intro-count"; box.append(count);
  const cards = INTRO_SECTIONS.map((sec, i) => { const c = document.createElement("section"); c.className = "intro-card"; c.id = "intro-card-" + i; const h3 = document.createElement("h3"); h3.textContent = sec.title; c.append(h3); for (const l of sec.lines) { const p = document.createElement("p"); p.textContent = l; c.append(p); } box.append(c); return c; });
  const nav = document.createElement("div"); nav.className = "intro-nav"; box.append(nav);
  const btn = (id: string, text: string, primary: boolean, on: () => void) => { const b = document.createElement("button"); b.id = id; b.type = "button"; b.textContent = text; if (primary) b.className = "primary"; b.onclick = on; return b; };
  const close = () => { wrap.remove(); onClose(); };
  let at = 0;
  const show = () => {
    cards.forEach((c, i) => { c.hidden = i !== at; }); count.textContent = `${at + 1} / ${cards.length}`; nav.replaceChildren();
    const last = at === cards.length - 1;
    // the first card: skip (the button the game has always had, #intro-ok) / next; then back / next; the last: back / start
    if (at === 0) nav.append(btn("intro-ok", "スキップしてスタート", false, close), btn("intro-next", "進む ›", true, () => { at++; show(); }));
    else nav.append(btn("intro-back", "‹ 戻る", false, () => { at--; show(); }), last ? btn("intro-start", "スタート", true, close) : btn("intro-next", "進む ›", true, () => { at++; show(); }));
    (nav.lastElementChild as HTMLElement | null)?.focus();
  };
  wrap.append(box); host.append(wrap); show();
}
