const motion = matchMedia('(prefers-reduced-motion: reduce)');
const desktop = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
const mobileHero = matchMedia('(max-width: 630px)');
const root = document.documentElement;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => value * value * (3 - 2 * value);
const el = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

const nav = el('.nav-dialog');
const navButton = el('.nav-trigger');
let navClosing = false;
function openMenu() {
  if (nav.open) return;
  const anchor = navButton.getBoundingClientRect();
  nav.style.animation = 'none';
  nav.showModal();
  const panel = nav.getBoundingClientRect();
  nav.style.setProperty('--menu-dx', anchor.x - panel.x + 'px');
  nav.style.setProperty('--menu-dy', anchor.y - panel.y + 'px');
  nav.style.setProperty('--menu-sx', anchor.width / panel.width);
  nav.style.setProperty('--menu-sy', anchor.height / panel.height);
  nav.style.removeProperty('animation');
  navButton.setAttribute('aria-expanded', 'true');
  el('.nav-close').focus({preventScroll:true});
}
function closeMenu(immediate = false) {
  if (!nav.open || navClosing) return;
  navClosing = true;
  nav.classList.add('is-closing');
  setTimeout(() => nav.close(), immediate || motion.matches ? 0 : 270);
}
navButton.addEventListener('click', openMenu);
el('.nav-close').addEventListener('click', () => closeMenu());
nav.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
nav.addEventListener('click', event => {
  if (event.target === nav) closeMenu();
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  nav.close();
  navClosing = false;
  const target = document.querySelector(link.hash);
  history.pushState(null, '', link.hash);
  requestAnimationFrame(() => {
    target.setAttribute('tabindex', '-1');
    target.focus({preventScroll:true});
    if (link.hash === '#contact') keepSectionAligned(target);
    else target.scrollIntoView();
  });
});
nav.addEventListener('close', () => {
  navClosing = false;
  nav.classList.remove('is-closing');
  navButton.setAttribute('aria-expanded', 'false');
});

const boot = el('.boot');
let seen = false;
try { seen = sessionStorage.getItem('drumfish-opened') === '1'; } catch {}
if (!seen && !motion.matches && !location.hash) {
  root.classList.add('has-boot');
  try { sessionStorage.setItem('drumfish-opened', '1'); } catch {}
  setTimeout(() => boot.classList.add('is-leaving'), 960);
  setTimeout(() => root.classList.remove('has-boot'), 1740);
}
const photos = all('[data-group][data-caption]');
const lightbox = el('.lightbox');
const largeImage = lightbox.querySelector('img');
const lightboxCaption = lightbox.querySelector('figcaption');
const lightboxControls = lightbox.querySelector('.lightbox-controls');
let photoGroup = [];
let photoIndex = 0;
let photoTrigger = null;
function showPhoto(step = 0) {
  photoIndex = (photoIndex + step + photoGroup.length) % photoGroup.length;
  const link = photoGroup[photoIndex];
  largeImage.src = link.href;
  largeImage.alt = link.querySelector('img')?.alt || link.dataset.caption;
  lightboxCaption.textContent = link.dataset.caption;
  lightboxControls.hidden = photoGroup.length < 2;
  lightboxControls.querySelector('span').textContent = photoIndex + 1 + ' / ' + photoGroup.length;
}
function openPhoto(link, trigger = link) {
  photoTrigger = trigger;
  photoGroup = photos.filter(item => item.dataset.group === link.dataset.group);
  photoIndex = photoGroup.indexOf(link);
  showPhoto();
  lightbox.showModal();
}
photos.forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openPhoto(link);
}));
lightboxControls.querySelectorAll('button').forEach(button => button.addEventListener('click', () => showPhoto(Number(button.dataset.dir))));
lightbox.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    showPhoto(event.key === 'ArrowRight' ? 1 : -1);
  }
});
lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
lightbox.addEventListener('close', () => {
  largeImage.removeAttribute('src');
  photoTrigger?.focus({preventScroll:true});
});

const sceneTabs = el('.scene-tabs');
const sceneStage = el('.story-scenes');
const sceneButtons = [...sceneTabs.querySelectorAll('[data-scene]')];
const scenes = [...sceneStage.querySelectorAll('[data-story]')];
const sceneRotation = sceneTabs.querySelector('.scene-rotation');
const canRotateScenes = 'IntersectionObserver' in window;
const sceneInterval = 6000;
let scenePlaying = canRotateScenes && !motion.matches;
let sceneInView = false;
let sceneHovered = false;
let currentScene = 0;
let sceneTimer;

function selectScene(index, animate = false) {
  currentScene = index;
  const key = sceneButtons[index].dataset.scene;
  sceneButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  scenes.forEach(scene => {
    scene.hidden = scene.dataset.story !== key;
    scene.classList.toggle('is-entering', animate && !scene.hidden);
  });
}
function scheduleScene() {
  clearTimeout(sceneTimer);
  if (!scenePlaying || !sceneInView || sceneHovered || document.hidden || nav.open || lightbox.open) return;
  sceneTimer = setTimeout(() => {
    selectScene((currentScene + 1) % sceneButtons.length, !motion.matches);
    scheduleScene();
  }, sceneInterval);
}
function setScenePlaying(playing) {
  scenePlaying = playing;
  const label = playing ? '暂停自动切换' : '开启自动切换';
  sceneRotation.dataset.playing = String(playing);
  sceneRotation.setAttribute('aria-label', label);
  sceneRotation.title = label;
  scheduleScene();
}

selectScene(0);
sceneTabs.hidden = false;
sceneRotation.hidden = !canRotateScenes;
setScenePlaying(scenePlaying);
sceneButtons.forEach((button, index) => button.addEventListener('click', () => {
  if (currentScene !== index) selectScene(index, !motion.matches);
  setScenePlaying(false);
}));
sceneRotation.addEventListener('click', () => setScenePlaying(!scenePlaying));

if (canRotateScenes) {
  new IntersectionObserver(([entry]) => {
    sceneInView = entry.isIntersecting && entry.intersectionRatio >= .35;
    scheduleScene();
  }, {threshold:.35}).observe(sceneStage);
  sceneTabs.addEventListener('focusin', event => {
    if (event.target !== sceneRotation) setScenePlaying(false);
  });
  sceneStage.addEventListener('focusin', () => setScenePlaying(false));
  sceneStage.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    sceneHovered = true;
    scheduleScene();
  });
  sceneStage.addEventListener('pointerleave', () => {
    sceneHovered = false;
    scheduleScene();
  });
  const modalObserver = new MutationObserver(scheduleScene);
  [nav,lightbox].forEach(dialog => modalObserver.observe(dialog, {attributes:true,attributeFilter:['open']}));
  document.addEventListener('visibilitychange', scheduleScene);
  motion.addEventListener('change', event => {
    if (event.matches) setScenePlaying(false);
  });
}

const addressButton = el('.copy-address');
addressButton.hidden = false;
addressButton.addEventListener('click', async () => {
  const address = el('#studio-address').textContent;
  try {
    await navigator.clipboard.writeText(address);
    el('.copy-status').textContent = '已复制教室地址';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el('#studio-address'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    el('.copy-status').textContent = '已选中地址，可长按或按复制快捷键';
  }
});

const previews = all('[data-preview]');
const previewLayer = el('.method-preview');
let previewTarget = null;
let previewTimer = null;
let previewAnchor = null;
let previewPinned = false;
let previewCycle = 0;
function placePreview() {
  if (!previewTarget) return;
  const frame = new Image();
  const width = innerWidth <= 630 ? Math.min(innerWidth * .66, 300) : Math.min(innerWidth * .30, 320);
  const target = previewTarget.getBoundingClientRect();
  const x = previewAnchor?.x ?? target.left + target.width * .46;
  const y = previewAnchor?.y ?? target.top + target.height * .5;
  if (target.bottom < 0 || target.top > innerHeight) {
    clearPreview();
    return;
  }
  frame.src = 'assets/' + previewTarget.dataset.preview;
  frame.alt = '';
  frame.className = 'preview-frame';
  frame.style.setProperty('--x', clamp(x, width * .53, innerWidth - width * .53) + 'px');
  frame.style.setProperty('--y', clamp(y - (previewPinned ? width * .24 : 0), width * .57, innerHeight - width * .25) + 'px');
  frame.style.setProperty('--angle', (previewCycle++ % 2 ? 5 : -6) + 'deg');
  previewLayer.append(frame);
  setTimeout(() => frame.remove(), motion.matches ? 2400 : 1560);
}
function clearPreview() {
  clearInterval(previewTimer);
  previewTarget = null;
  previewPinned = false;
  previewAnchor = null;
  previewLayer.replaceChildren();
  previews.forEach(button => button.setAttribute('aria-pressed','false'));
}
function startPreview(button, point, pin = false) {
  if (previewTarget === button && !pin) {
    previewAnchor = point;
    return;
  }
  clearPreview();
  previewTarget = button;
  previewPinned = pin;
  previewAnchor = point;
  button.setAttribute('aria-pressed','true');
  placePreview();
  if (!motion.matches) previewTimer = setInterval(placePreview, 525);
}
previews.forEach(button => {
  button.setAttribute('aria-pressed','false');
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !previewPinned) startPreview(button, {x:event.clientX,y:event.clientY});
  });
  button.addEventListener('pointermove', event => {
    if (previewTarget === button && !previewPinned) previewAnchor = {x:event.clientX,y:event.clientY};
  });
  button.addEventListener('pointerleave', () => { if (!previewPinned) clearPreview(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) startPreview(button,null); });
  button.addEventListener('blur', () => { if (!previewPinned) clearPreview(); });
  button.addEventListener('click', () => {
    if (previewTarget === button && previewPinned) clearPreview();
    else startPreview(button,null,true);
  });
});
document.addEventListener('click', event => {
  if (previewTarget && !event.target.closest('[data-preview]')) clearPreview();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && previewTarget) clearPreview(); });

all('.flip-card').forEach((card, index) => {
  const front = card.querySelector('.flip-front');
  const back = card.querySelector('.flip-back');
  const more = card.querySelector('.flip-more');
  const backButton = card.querySelector('.flip-return');
  let pinned = false;
  back.id = 'practice-details-' + (index + 1);
  more.setAttribute('aria-controls',back.id);
  function flip(active, moveFocus = false) {
    card.classList.toggle('is-flipped',active);
    front.inert = active;
    back.inert = !active;
    more.setAttribute('aria-expanded',String(active));
    if (moveFocus) (active ? backButton : more).focus({preventScroll:true});
  }
  flip(false);
  more.addEventListener('click', () => { pinned = true; flip(true,true); });
  backButton.addEventListener('click', () => { pinned = false; flip(false,true); });
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && desktop.matches && !card.contains(document.activeElement)) flip(true);
  });
  card.addEventListener('pointerleave', () => { if (!pinned && !card.contains(document.activeElement)) flip(false); });
  card.addEventListener('focusout', event => { if (pinned && !card.contains(event.relatedTarget)) { pinned = false; flip(false); } });
  card.addEventListener('keydown', event => {
    if (event.key === 'Escape' && card.classList.contains('is-flipped')) {
      event.stopPropagation();
      pinned = false;
      flip(false,true);
    }
  });
});

const beatStatus = el('#beat-status');
let beatAttempt = 0;
all('[data-drum]').forEach(button => {
  const sample = document.getElementById('pad-' + button.dataset.drum);
  let highlightTimer;
  button.addEventListener('click', () => {
    const attempt = ++beatAttempt;
    beatStatus.hidden = true;
    beatStatus.textContent = '';
    button.classList.add('is-hit');
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => button.classList.remove('is-hit'),135);

    if (sample.currentTime > 0) sample.currentTime = 0;
    sample.play().catch(error => {
      if (error.name === 'AbortError' || attempt !== beatAttempt) return;
      beatStatus.hidden = false;
      beatStatus.textContent = '这次没能播放。请重试，或用系统浏览器打开此页。';
    });
  });
});

const hero = el('.hero');
const heroCopy = el('.hero-copy');
const heroStage = el('.hero-grid');
const art = el('.hero-art');
const heroBooking = el('.hero-booking');
const contact = el('#contact');
const props = all('.prop');
const wipe = el('.hero-wipe');
const badge = el('.hover-badge');
let hovered = null;
let wipeMotion;
const pointer = {x:0,y:0,realX:0,realY:0,badgeX:-100,badgeY:-100,px:0,py:0};
function setPropHover(prop, event) {
  if (!desktop.matches || motion.matches || scrollY > heroHeight * .24 || nav.open) return;
  const frame = heroStage.getBoundingClientRect();
  const hit = prop.getBoundingClientRect();
  if (hovered !== prop) {
    hovered?.classList.remove('is-over');
    hovered = prop;
    prop.classList.add('is-over');
    wipe.style.setProperty('--wipe-color',prop.dataset.color);
    wipe.style.setProperty('--wipe-x',hit.x + hit.width / 2 - frame.x + 'px');
    wipe.style.setProperty('--wipe-y',hit.y + hit.height / 2 - frame.y + 'px');
    if (!badge.classList.contains('is-visible')) {
      pointer.badgeX = event.clientX;
      pointer.badgeY = event.clientY;
    }
    badge.textContent = prop.dataset.label;
    badge.classList.add('is-visible');
    wipe.classList.add('is-color');
    wipeMotion?.cancel();
    wipeMotion = wipe.animate([
      {clipPath:'circle(0 at var(--wipe-x) var(--wipe-y))'},
      {clipPath:'circle(145vmax at var(--wipe-x) var(--wipe-y))'}
    ],{duration:770,easing:'cubic-bezier(.2,.75,.2,1)' });
  }
}
function clearPropHover() {
  hovered?.classList.remove('is-over');
  hovered = null;
  badge.classList.remove('is-visible');
  wipeMotion?.cancel();
  wipe.classList.remove('is-color');
}
hero.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  pointer.x = event.clientX / innerWidth * 2 - 1;
  pointer.y = event.clientY / innerHeight * 2 - 1;
  pointer.realX = event.clientX;
  pointer.realY = event.clientY;
  const prop = event.target.closest('.prop');
  if (prop) {
    const hit = prop.getBoundingClientRect();
    const dx = (event.clientX - hit.x - hit.width * .5) / (hit.width * .43);
    const dy = (event.clientY - hit.y - hit.height * .5) / (hit.height * .43);
    if (dx * dx + dy * dy <= 1.08) setPropHover(prop,event);
    else clearPropHover();
  } else clearPropHover();
});
hero.addEventListener('pointerleave', () => {
  pointer.x = pointer.y = 0;
  clearPropHover();
});

const copyBlocks = all('.scroll-copy').map(node => ({ node, letters: [], shown: 0 }));
function splitText(block) {
  const walker = document.createTreeWalker(block.node,NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    if (node.parentElement.closest('button')) return;
    const replacement = document.createDocumentFragment();
    for (const letter of node.data) {
      if (!letter.trim()) {
        replacement.append(letter);
        continue;
      }
      const span = document.createElement('span');
      span.className = 'scroll-char';
      span.textContent = letter;
      replacement.append(span);
      block.letters.push(span);
    }
    node.replaceWith(replacement);
  });
}
copyBlocks.forEach(splitText);
const stack = el('.course-stack');
const slots = all('.course-slot').map((slot,index) => {
  slot.style.setProperty('--index',index+2);
  return {slot, card:slot.firstElementChild, top:0, p:0};
});
const curtain = el('.curtain');
const seam = el('.seam-link');
const loop = el('.loop-end');
const loopInner = hero.cloneNode(true);
loopInner.removeAttribute('aria-labelledby');
loopInner.querySelectorAll('[id]').forEach(item => item.removeAttribute('id'));
loopInner.querySelectorAll('.hover-badge').forEach(item => item.remove());
loopInner.inert = true;
loop.replaceChildren(loopInner);
const loopProps = [...loopInner.querySelectorAll('.prop')];
const loopArt = loopInner.querySelector('.hero-art');
const heroViewSwitch = el('.hero-view-switch');
const heroViewButtons = [...heroViewSwitch.querySelectorAll('button')];
loop.hidden = motion.matches;

function selectHeroView(view) {
  art.dataset.propView = view;
  loopArt.dataset.propView = view;
  heroViewButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.propView === view));
  });
  props.forEach(prop => {
    const isKit = prop.classList.contains('prop-kit');
    prop.inert = mobileHero.matches && isKit !== (view === 'kit');
  });
}

heroViewButtons.forEach(button => {
  button.addEventListener('click', () => selectHeroView(button.dataset.propView));
});
mobileHero.addEventListener('change', () => selectHeroView(art.dataset.propView));
selectHeroView(art.dataset.propView);
heroViewSwitch.hidden = false;

let heroHeight = 1;
let running = 0;
let scrollDirty = true;
let wrapped = false;
let wrapLock = 0;
let lastY = window.scrollY;

function measure() {
  heroHeight = hero.offsetHeight;
  let offset = stack.getBoundingClientRect().top + scrollY;
  slots.forEach(state => {
    state.top = offset;
    offset += state.slot.offsetHeight + parseFloat(getComputedStyle(state.slot).marginBottom);
  });
  scrollDirty = true;
  schedule();
}
function jumpTo(y) {
  wrapLock = performance.now() + 550;
  window.scrollTo({top:y,behavior:'instant'});
  lastY = y;
}
function drawScroll(time) {
  const y = window.scrollY;
  const vh = innerHeight;
  const vw = innerWidth;
  scrollDirty = false;
  const reduced = motion.matches;
  root.classList.toggle('js-motion',!reduced);
  document.body.classList.toggle('hero-view',y < heroHeight * .42 || (!loop.hidden && y + vh >= loop.offsetTop + vh * .72));
  const showBookingDock = vw <= 630 && heroBooking.getBoundingClientRect().bottom <= 0 &&
    heroHeight - y <= vh - 82 && contact.getBoundingClientRect().top > vh * .55;
  document.body.classList.toggle('show-booking-dock', showBookingDock);

  copyBlocks.forEach(({node,letters},index) => {
    const rect = node.getBoundingClientRect();
    const block = copyBlocks[index];
    if (rect.top > vh * 1.03) return;
    const p = clamp((vh*.93 - rect.top) / Math.max(1,rect.height + vh*.34));
    const count = Math.round(p * letters.length);
    for (let i=Math.min(count,block.shown);i<Math.max(count,block.shown);i++) {
      letters[i].classList.toggle('is-lit',i<count);
    }
    block.shown = count;
  });

  if (vw > 900 && !reduced) {
    slots.forEach(state => {
      state.p = clamp((y + vh*.95 - state.top) / (vh*.69));
    });
    slots.forEach((state,index) => {
      if (y + vh * 2 < state.top || y - vh * 4 > state.top) return;
      const entry = 1 - smooth(state.p);
      const direction = index % 2 === 0 ? -1 : 1;
      const depth = slots.slice(index + 1).reduce((total,next) => total + smooth(next.p),0);
      state.card.style.setProperty('--card-transform',`perspective(1400px) translate3d(${entry*direction*vw*.94}px,${entry*62-depth*13}px,${-depth*36}px) rotateY(${entry*direction*-8}deg) rotateZ(${entry*direction*8}deg) scale(${1-depth*.022})`);
    });
  }

  if (!reduced) {
    const curtainRect = curtain.getBoundingClientRect();
    if (curtainRect.bottom > -vh && curtainRect.top < vh * 1.2) {
      const p = clamp((vh - curtainRect.top) / (vh * .71));
      curtain.style.setProperty('--curtain-y',-p * curtainRect.height * 1.7 + 'px');
      curtain.style.setProperty('--curtain-x',1 + Math.sin(p * Math.PI) * .32);
    }
    const seamRect = seam.getBoundingClientRect();
    const seamP = smooth(clamp((vh - seamRect.top) / (vh * .79)));
    seam.style.setProperty('--seam-offset',(1-seamP) * 16+'%');
    seam.style.setProperty('--seam-scale',.59 + seamP * .44);

    if (!nav.open && !lightbox.open && time > wrapLock && y > lastY && y > vh && innerHeight + y >= root.scrollHeight - 5) {
      wrapped = true;
      if (location.hash) history.replaceState(null,'',location.pathname + location.search);
      jumpTo(2);
      return;
    }
  }
  lastY = y;
}
function updateLoopPose(time) {
  if (motion.matches || loop.hidden || loop.getBoundingClientRect().top >= innerHeight) return;
  schedule();
  loopProps.forEach((prop,index) => {
    const depth = Number(prop.dataset.depth);
    const phase = index * 1.41;
    prop.style.setProperty('--dx',Math.sin(time*.0013 + phase) * depth * 10+'px');
    prop.style.setProperty('--dy',Math.cos(time*.0016 + phase) * depth * 9+'px');
    prop.style.setProperty('--turn',Math.sin(time*.001 + phase) * depth * 3.4+'deg');
  });
}
function animateHero(time) {
  const vh = innerHeight;
  const vw = innerWidth;
  const position = window.scrollY;
  if (motion.matches || position >= heroHeight + 35 || document.hidden) return false;
  const p = clamp(position / Math.min(vh,heroHeight));
  pointer.px += (pointer.x-pointer.px)*.062;
  pointer.py += (pointer.y-pointer.py)*.062;
  pointer.badgeX += (pointer.realX-pointer.badgeX)*.17;
  pointer.badgeY += (pointer.realY-pointer.badgeY)*.17;
  const spreading = smooth(clamp((p-.14)/.72));
  const lift = smooth(clamp((p-.02)/.45));
  const wide = vw > 900;
  if (p > .24 && hovered) clearPropHover();
  props.forEach((prop,index) => {
    const depth = Number(prop.dataset.depth);
    const direction = Number(prop.dataset.x);
    const phase = index * 1.41;
    const x = Math.sin(time*.0013 + phase) * depth * 10 + (wide ? pointer.px * depth * 24 - spreading * direction * vw * (index === 0 ? .42 : .32) : spreading * direction * 18);
    const y = Math.cos(time*.0016 + phase) * depth * 9 + (wide ? pointer.py * depth * 18 - lift * depth * 114 : -lift * depth * 22);
    const turn = Math.sin(time*.001 + phase) * depth * 3.4 + spreading * direction * 11;
    prop.style.setProperty('--dx',x.toFixed(2)+'px');
    prop.style.setProperty('--dy',y.toFixed(2)+'px');
    prop.style.setProperty('--turn',turn.toFixed(2)+'deg');
  });
  art.style.opacity = String(1 - spreading * .8);
  const copyExit = smooth(clamp((p - .15) / .69));
  heroCopy.style.setProperty('--copy-shift', -copyExit*41+'px');
  heroCopy.style.setProperty('--copy-alpha',1-copyExit);
  if (hovered) {
    badge.style.setProperty('--badge-x',pointer.badgeX + 'px');
    badge.style.setProperty('--badge-y',pointer.badgeY + 'px');
  }
  return true;
}
function frame(time) {
  running = 0;
  if (scrollDirty) drawScroll(time);
  if (animateHero(time)) schedule();
  updateLoopPose(time);
}
function schedule() {
  if (!running && !document.hidden) running = requestAnimationFrame(frame);
}
window.addEventListener('scroll', () => { scrollDirty = true; schedule(); },{passive:true});
window.addEventListener('resize', measure);
window.addEventListener('load', measure,{once:true});
window.addEventListener('wheel', event => {
  if (event.deltaY < 0 && scrollY <= 2 && wrapped && desktop.matches && !motion.matches && !nav.open && !lightbox.open && performance.now() > wrapLock) {
    jumpTo(loopInner.getBoundingClientRect().top + scrollY - 2);
  }
},{passive:true});
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
motion.addEventListener('change', () => {
  loop.hidden = motion.matches;
  if (motion.matches) {
    clearPreview();
    clearPropHover();
    art.style.opacity = '';
    heroCopy.style.removeProperty('--copy-alpha');
    slots.forEach(state => state.card.style.removeProperty('--card-transform'));
  }
  measure();
});
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(stack);
measure();

function keepSectionAligned(section) {
  const hash = location.hash;
  const alignment = new AbortController();
  const cancelAlignment = () => alignment.abort();
  section.scrollIntoView({block:'start',behavior:'instant'});
  ['pointerdown','wheel','touchstart','keydown','pagehide'].forEach(type =>
    window.addEventListener(type, cancelAlignment, {passive:true,signal:alignment.signal})
  );
  const pageReady = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise(resolve => window.addEventListener('load', resolve, {once:true}));
  Promise.all([pageReady, document.fonts?.ready]).then(() => {
    if (alignment.signal.aborted || location.hash !== hash) {
      cancelAlignment();
      return;
    }
    let alignmentFrame;
    const alignSection = () => {
      cancelAnimationFrame(alignmentFrame);
      alignmentFrame = requestAnimationFrame(() => {
        if (!alignment.signal.aborted && location.hash === hash) {
          section.scrollIntoView({block:'start',behavior:'instant'});
        }
      });
    };
    // A gallery above the target can upgrade from its list to a canvas after load.
    const layout = 'ResizeObserver' in window ? new ResizeObserver(alignSection) : null;
    layout?.observe(el('main'));
    alignSection();
    const stop = setTimeout(cancelAlignment,1600);
    alignment.signal.addEventListener('abort', () => {
      layout?.disconnect();
      cancelAnimationFrame(alignmentFrame);
      clearTimeout(stop);
    }, {once:true});
  });
}

const initialSection = document.getElementById(location.hash.slice(1));
if (initialSection?.matches('main section') && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
  keepSectionAligned(initialSection);
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!event.target.closest('a[href="#contact"]')) return;
  event.preventDefault();
  if (location.hash !== '#contact') history.pushState(null, '', '#contact');
  contact.setAttribute('tabindex', '-1');
  contact.focus({preventScroll:true});
  keepSectionAligned(contact);
});

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.remove('reveal-pending');
    entry.target.classList.add('reveal-shown');
    reveal.unobserve(entry.target);
  }),{rootMargin:'0px 0px -8% 0px',threshold:.12});
  all('.section-head,.teacher-text,.teacher-photo,.contact-grid').forEach(item => {
    item.classList.add('reveal-pending');
    reveal.observe(item);
  });
}

const awardLinks = photos.filter(link => link.dataset.group === 'awards');
let orbitInstance;
async function loadOrbit() {
  const section = el('.orbit');
  if (motion.matches || orbitInstance || !window.WebGLRenderingContext) return;
  orbitInstance = 'loading';
  try {
    const { createOrbit } = await import('./orbit.js');
    orbitInstance = await createOrbit(section,awardLinks,link => openPhoto(link,el('.orbit-mode')),motion);
  } catch {
    orbitInstance = false;
  }
}
if ('IntersectionObserver' in window) {
  const preloadOrbit = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    loadOrbit();
    preloadOrbit.disconnect();
  },{rootMargin:'380px 0px'});
  preloadOrbit.observe(el('.orbit'));
} else loadOrbit();
