/**
 * 场景管理器：基于 hash 的轻量路由，负责场景注册、跳转与过场动画。
 * 用法：
 *   registerScene('opening', { mount(root, params), destroy? })
 *   navigate('tree', { from: 'opening' })
 */

import { consumeRouteParams } from './store.js';

const scenes = new Map();
const LEAVE_MS = 420;
let currentName = null;
let currentKey = null;
let navigating = false;

export function registerScene(name, impl) {
  scenes.set(name, impl);
}

/** 跳转到目标场景（通过 location.hash 触发，支持浏览器前进后退） */
export function navigate(name, params = null) {
  if (params) setParamsFor(name, params);
  const target = `#${name}`;
  if (location.hash === target) {
    handleRouteChange();
  } else {
    location.hash = name;
  }
}

/** 一次性参数表：navigate 时写入，目标场景 mount 时读取 */
const pendingParams = new Map();
function setParamsFor(name, params) {
  pendingParams.set(name, params);
}

export function currentScene() {
  return currentName;
}

export function startRouter(defaultScene = 'opening') {
  window.addEventListener('hashchange', handleRouteChange);
  if (!location.hash) history.replaceState(null, '', `#${defaultScene}`);
  handleRouteChange();
}

function handleRouteChange() {
  const requested = (location.hash || '').replace(/^#\/?/, '');
  const [nameRaw, subPath] = requested.split('/');
  const name = scenes.has(nameRaw) ? nameRaw : 'opening';
  const routeKey = name + '/' + (subPath || '');
  if (navigating || routeKey === currentKey) return;
  render(name, subPath || null, routeKey);
}

async function render(name, subPath = null, routeKey = null) {
  navigating = true;
  let params = pendingParams.get(name) ?? consumeRouteParams();
  if (!params && subPath) params = { id: subPath };
  pendingParams.delete(name);

  const root = document.getElementById('scene-root');
  const prev = currentName ? scenes.get(currentName) : null;

  // 旧场景淡出
  if (prev && prev.el) {
    prev.el.classList.remove('scene-enter');
    prev.el.classList.add('scene-leave');
    await wait(LEAVE_MS);
    prev.destroy?.();
    prev.el.remove();
  }

  // 新场景挂载
  const impl = scenes.get(name);
  const el = document.createElement('section');
  el.className = 'scene scene-enter';
  root.appendChild(el);
  impl.el = el;
  impl.mount(el, params ?? {});
  currentName = name;
  currentKey = routeKey || name;
  navigating = false;
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
