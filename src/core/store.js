/**
 * 极简全局状态：跨场景传递数据。
 * 例如 Tree 场景点亮的装饰集合、场景间传参，都放在这里。
 */

const state = {
  /** 已点亮的装饰 id 集合 */
  unlockedOrnaments: new Set(),
  /** 场景跳转时携带的一次性参数 */
  routeParams: null,
};

export function unlockOrnament(id) {
  state.unlockedOrnaments.add(id);
}

export function isOrnamentUnlocked(id) {
  return state.unlockedOrnaments.has(id);
}

export function unlockedCount() {
  return state.unlockedOrnaments.size;
}

export function resetProgress() {
  state.unlockedOrnaments.clear();
}

/** 一次性路由参数：navigate(name, params) 写入，目标场景读取后即清除 */
export function setRouteParams(params) {
  state.routeParams = params;
}

export function consumeRouteParams() {
  const p = state.routeParams;
  state.routeParams = null;
  return p;
}
