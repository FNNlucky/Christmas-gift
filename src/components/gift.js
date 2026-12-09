/**
 * CSS 绘制的神秘礼物盒（树场景小盒 / 终章大盒共用同一套样式与标记）。
 * state 类名：.is-open 触发开盒动画。
 */

export function giftBoxMarkup() {
  return `
    <span class="gift-box">
      <span class="gift-glow"></span>
      <span class="gift-body">
        <span class="gift-ribbon gift-ribbon-v"></span>
      </span>
      <span class="gift-lid">
        <span class="gift-ribbon gift-ribbon-v"></span>
        <span class="gift-bow"></span>
        <span class="gift-knot"></span>
      </span>
    </span>`;
}
