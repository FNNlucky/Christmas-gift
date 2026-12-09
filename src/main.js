/**
 * 入口：初始化粒子画布、音乐开关，注册场景并启动 hash 路由。
 * 启动时探测 public/gift/gift.json（「保存项目」的 gift.json 也可用于此网页部署方式）：
 * 存在则自动应用为运行时配置，不存在则照常演示默认内容。
 */

import './styles/base.css';
import './styles/components.css';

import { initFx } from './core/fx.js';
import { registerScene, startRouter } from './core/scene-manager.js';
import { loadExternalGift } from './core/gift-loader.js';
import { mountMusicToggle } from './components/music-toggle.js';
import { openingScene } from './scenes/opening.js';
import { treeScene } from './scenes/tree.js';
import { finaleScene } from './scenes/finale.js';
import { creatorScene } from './scenes/creator.js';
import { giftScene } from './scenes/gift.js';

initFx();
mountMusicToggle();

registerScene('opening', openingScene);
registerScene('tree', treeScene);
registerScene('finale', finaleScene);
registerScene('create', creatorScene);
registerScene('gift', giftScene);

// 最多等 2.5 秒探测外部礼物配置，避免拖慢演示页启动
Promise.race([
  loadExternalGift(),
  new Promise((resolve) => setTimeout(resolve, 2500)),
]).then(() => startRouter('opening'));
