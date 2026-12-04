import { OPENING_DURATION, openingFrame } from './opening.js';

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.nav');

function closeMenu() {
  menuButton.setAttribute('aria-expanded', 'false');
}

menuButton.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!expanded));
});

navigation.addEventListener('click', event => {
  if (event.target.closest('a')) closeMenu();
});

document.querySelector('.header').addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuButton.focus();
  }
});

const copyButton = document.querySelector('.copy-address');
const copyStatus = document.querySelector('.copy-status');

if (navigator.clipboard) {
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    const address = document.querySelector('#studio-address').textContent.trim();
    try {
      await navigator.clipboard.writeText(address);
      copyStatus.textContent = '已复制教室地址';
    } catch {
      copyStatus.textContent = '请长按或选中文字复制地址';
    }
  });
}

const photoDialog = document.querySelector('.photo-dialog');

if (typeof photoDialog.showModal === 'function') {
  const photoImage = photoDialog.querySelector('img');
  const photoCaption = photoDialog.querySelector('figcaption');
  const paging = photoDialog.querySelector('.photo-pagination');
  const photoCount = paging.querySelector('.photo-count');
  let photos = [];
  let photoIndex = 0;

  function showPhoto(index) {
    photoIndex = (index + photos.length) % photos.length;
    const link = photos[photoIndex];

    photoImage.src = link.href;
    photoImage.alt = link.querySelector('img')?.alt ?? link.dataset.photo;
    photoCaption.textContent = link.dataset.photo;
    paging.hidden = photos.length < 2;
    photoCount.textContent = (photoIndex + 1) + ' / ' + photos.length;
  }

  document.querySelectorAll('.photo-link').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      stopStoryPlayback();

      const collection = link.closest('.field-stage, .achievement-strip');
      photos = collection ? [...collection.querySelectorAll('.photo-link')] : [link];
      showPhoto(photos.indexOf(link));
      photoDialog.showModal();
    });
  });

  paging.querySelector('[data-photo-prev]').addEventListener('click', () => showPhoto(photoIndex - 1));
  paging.querySelector('[data-photo-next]').addEventListener('click', () => showPhoto(photoIndex + 1));

  photoDialog.addEventListener('keydown', event => {
    if (photos.length < 2) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(photoIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  photoDialog.addEventListener('click', event => {
    if (event.target === photoDialog) photoDialog.close();
  });
}

document.documentElement.classList.add('js');

function setupPhotoTabs(tabList, display, onManualSelection) {
  const tabs = [...tabList.querySelectorAll('button')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  let active = 0;

  function select(index) {
    active = index;
    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      const panel = panels[tabIndex];

      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.classList.toggle('is-active', selected);
      panel.inert = !selected;
      panel.setAttribute('aria-hidden', String(!selected));
    });
  }

  tabList.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => {
      onManualSelection?.();
      select(index);
    });
  });

  tabList.addEventListener('keydown', event => {
    const selected = tabs.indexOf(event.target);
    if (selected < 0) return;

    let next;
    switch (event.key) {
      case 'ArrowRight':
        next = (selected + 1) % tabs.length;
        break;
      case 'ArrowLeft':
        next = (selected + tabs.length - 1) % tabs.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    onManualSelection?.();
    select(next);
    tabs[next].focus();
  });

  select(0);
  display.classList.add('is-tabbed');
  tabList.hidden = false;

  return { select, get active() { return active; }, length: tabs.length };
}

setupPhotoTabs(document.querySelector('.studio-tabs'), document.querySelector('.gallery'));

const fieldStory = document.querySelector('.field-story');
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
const storyTabs = setupPhotoTabs(fieldStory.querySelector('.field-tabs'), fieldStory.querySelector('.field-stage'), stopStoryPlayback);
const STORY_INTERVAL_MS = 2050;
fieldStory.style.setProperty('--story-interval', STORY_INTERVAL_MS + 'ms');
let storyTimer = 0;
let storyStarted = false;

function stopStoryPlayback() {
  clearTimeout(storyTimer);
  storyTimer = 0;
  fieldStory.classList.remove('is-playing');
}

function advancePhotoStory() {
  storyTabs.select(storyTabs.active + 1);
  if (storyTabs.active === storyTabs.length - 1) {
    stopStoryPlayback();
  } else {
    storyTimer = setTimeout(advancePhotoStory, STORY_INTERVAL_MS);
  }
}

motionAllowed.addEventListener('change', stopStoryPlayback);
fieldStory.addEventListener('focusin', event => {
  if (event.target === fieldStory) return;
  storyStarted = true;
  stopStoryPlayback();
});

const beatRoom = document.querySelector('.beat-room');
const AudioEngine = window.AudioContext || window.webkitAudioContext;
if (AudioEngine) {
  beatRoom.hidden = false;
  let audio;
  let noise;
  const pads = beatRoom.querySelectorAll('[data-drum]');
  pads.forEach(pad => pad.addEventListener('click', async () => {
    audio ??= new AudioEngine();
    await audio.resume();
    const type = pad.dataset.drum;
    const now = audio.currentTime;
    const gain = audio.createGain();
    gain.connect(audio.destination);
    if (type === 'kick') {
      const tone = audio.createOscillator();
      tone.frequency.setValueAtTime(150, now);
      tone.frequency.exponentialRampToValueAtTime(46, now + 0.15);
      gain.gain.setValueAtTime(0.53, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      tone.connect(gain);
      tone.start(now);
      tone.stop(now + 0.29);
    } else {
      if (!noise) {
        noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.22), audio.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const hit = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const isHat = type === 'hat';
      filter.type = isHat ? 'highpass' : 'bandpass';
      filter.frequency.value = isHat ? 7100 : 1450;
      gain.gain.setValueAtTime(isHat ? 0.23 : 0.48, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isHat ? 0.07 : 0.20));
      hit.buffer = noise;
      hit.connect(filter).connect(gain);
      hit.start(now);
    }
    if (motionAllowed.matches) {
      pad.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 230, easing: 'ease-out' });
      const pulse = document.createElement('i');
      pulse.className = 'beat-pulse';
      pulse.setAttribute('aria-hidden', 'true');
      pad.querySelector('.beat-pulse')?.remove();
      pad.append(pulse);
      pulse.addEventListener('animationend', () => pulse.remove(), { once: true });
    }
  }));
}

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.14 });

  document.querySelectorAll('[data-reveal]').forEach(section => reveal.observe(section));

  const storyVisibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      stopStoryPlayback();
      return;
    }
    if (storyStarted || !motionAllowed.matches) return;
    storyStarted = true;
    fieldStory.classList.add('is-playing');
    storyTimer = setTimeout(advancePhotoStory, STORY_INTERVAL_MS);
  }, { rootMargin: '0px 0px -18% 0px' });
  storyVisibility.observe(fieldStory.querySelector('.field-visuals'));
}

const header = document.querySelector('.header');
const hero = document.querySelector('.hero');
const heroFrame = hero.querySelector('.hero-frame');
const replay = hero.querySelector('.replay-button');
const openingScrub = hero.querySelector('.opening-scrub');
const titleWords = [...hero.querySelectorAll('.hero-word')];
const grading = document.querySelector('#grading');
const gradingFrame = grading.querySelector('.grading-frame');
const gradeControls = grading.querySelector('.grade-controls');
const gradeButtons = [...gradeControls.querySelectorAll('button')];
const contact = document.querySelector('#contact');
const topAction = document.querySelector('.header-action');
const floatingContact = document.querySelector('.floating-contact');
const navSections = [...navigation.querySelectorAll('a')].map(link => ({
  link,
  section: document.querySelector(link.hash),
}));
const gradeMotion = matchMedia('(min-width: 900px) and (min-height: 650px) and (prefers-reduced-motion: no-preference)');
const heroMotion = gradeMotion;
const compactLayout = matchMedia('(max-width: 550px)');
const progress = value => Math.min(1, Math.max(0, value));

let pendingFrame = 0;
let activeNav = null;
let activeGrade = -1;

function readGradeScene(headerHeight) {
  const bounds = grading.getBoundingClientRect();
  const travel = Math.max(1, bounds.height - gradingFrame.offsetHeight);
  return { top: bounds.top + scrollY, travel, passed: headerHeight - bounds.top };
}

function updatePageMotion() {
  pendingFrame = 0;
  const headerHeight = header.offsetHeight;
  const heroBounds = hero.getBoundingClientRect();
  const contactTop = contact.getBoundingClientRect().top;
  const storyBounds = fieldStory.getBoundingClientRect();
  const photosInView = storyBounds.top < innerHeight - 72 && storyBounds.bottom > headerHeight;
  const readingDistance = document.documentElement.scrollHeight - innerHeight;
  const current = navSections.filter(item => item.section.getBoundingClientRect().top <= headerHeight + 36).at(-1);
  const gradeScene = gradeMotion.matches ? readGradeScene(headerHeight) : null;

  header.style.setProperty('--reading-progress', readingDistance > 0 ? progress(scrollY / readingDistance) : 0);
  if (motionAllowed.matches && photosInView) {
    const drift = progress((innerHeight - storyBounds.top) / (storyBounds.height + innerHeight));
    fieldStory.style.setProperty('--photo-drift', drift);
  }
  if (heroMotion.matches) {
    const travel = Math.max(1, heroBounds.height - heroFrame.offsetHeight - 1);
    const phase = progress((headerHeight - heroBounds.top) / travel);
    hero.style.setProperty('--hero-phase', phase);
    hero.style.setProperty('--detail-mix', progress((phase - 0.24) / 0.54));
    hero.style.setProperty('--copy-exit', progress((phase - 0.47) / 0.53));
  }

  const contactIsInView = contactTop < innerHeight * 0.8;
  if (compactLayout.matches && motionAllowed.matches && heroBounds.bottom > headerHeight) {
    const drift = progress((headerHeight - heroBounds.top) / 220);
    hero.style.setProperty('--mobile-stage-drift', drift);
  }
  const showBooking = compactLayout.matches ? heroBounds.bottom < headerHeight : heroBounds.bottom < innerHeight * 0.55 && !photosInView;
  floatingContact.classList.toggle('is-visible', showBooking && !contactIsInView);
  topAction.classList.toggle('is-current', contactIsInView);

  const nextNav = contactTop <= headerHeight + 36 ? null : current?.link;
  if (nextNav !== activeNav) {
    activeNav?.removeAttribute('aria-current');
    nextNav?.setAttribute('aria-current', 'location');
    activeNav = nextNav;
  }

  if (gradeScene) {
    const scrollPhase = gradeScene.passed / gradeScene.travel;
    const stepOffset = progress((scrollPhase - 0.08) / 0.84) * (gradeButtons.length - 1);
    const nearest = Math.round(stepOffset);
    grading.style.setProperty('--grade-offset', stepOffset);
    if (nearest !== activeGrade) {
      gradeButtons[activeGrade]?.removeAttribute('aria-current');
      gradeButtons[nearest].setAttribute('aria-current', 'step');
      activeGrade = nearest;
    }
  }
}

function queueMotionUpdate() {
  if (!pendingFrame) pendingFrame = requestAnimationFrame(updatePageMotion);
}

function configureGradeMotion() {
  document.documentElement.classList.toggle('has-grade-motion', gradeMotion.matches);
  gradeControls.hidden = !gradeMotion.matches;
  queueMotionUpdate();
}

gradeButtons.forEach((button, index) => {
  button.addEventListener('click', () => {
    const headerHeight = header.offsetHeight;
    const { top, travel } = readGradeScene(headerHeight);
    const stepPhase = 0.08 + 0.84 * index / (gradeButtons.length - 1);
    window.scrollTo({ top: top - headerHeight + travel * stepPhase, behavior: 'smooth' });
  });
});

gradeMotion.addEventListener('change', configureGradeMotion);
let openingRequest = 0;
let openingStart = null;
let openingAnchor = 0;
let openingWasInteractedWith = false;

function renderOpening(time, seeking = false) {
  const frame = openingFrame(time);
  hero.classList.toggle('is-opening', seeking || time < OPENING_DURATION);

  for (const [property, value] of [
    ['--wide-scale', frame.wideScale],
    ['--wide-x', frame.wideX + '%'],
    ['--wide-y', frame.wideY + '%'],
    ['--detail-scale', frame.detailScale],
    ['--detail-y', frame.detailY + '%'],
    ['--cut-top', frame.cutTop + '%'],
    ['--cut-bottom', frame.cutBottom + '%'],
    ['--light-x', frame.lightX + '%'],
    ['--light-alpha', frame.lightLevel],
    ['--location-in', frame.label],
    ['--caption-in', frame.copy],
    ['--actions-in', frame.actions],
    ['--opening-progress', frame.progress],
    ['--strike-alpha', frame.strikeAlpha],
    ['--strike-travel', frame.strikeTravel],
  ]) {
    hero.style.setProperty(property, value);
  }

  frame.words.forEach((amount, index) => {
    titleWords[index].style.setProperty('--word-in', amount);
  });

  openingScrub.value = String(Math.round(time / 0.05) * 0.05);
}

function stopOpening() {
  cancelAnimationFrame(openingRequest);
  openingRequest = 0;
}

function playOpening(timestamp) {
  openingStart ??= timestamp;
  const playbackRate = compactLayout.matches ? 1.6 : 1;
  const time = Math.min((timestamp - openingStart) / 1000 * playbackRate, OPENING_DURATION);
  renderOpening(time);
  if (time < OPENING_DURATION) {
    openingRequest = requestAnimationFrame(playOpening);
  } else {
    openingRequest = 0;
  }
}

function startOpening() {
  stopOpening();
  openingStart = null;
  openingAnchor = scrollY;
  renderOpening(0);
  openingRequest = requestAnimationFrame(playOpening);
}

function configureHeroMotion() {
  hero.classList.toggle('has-scroll-cinema', heroMotion.matches);
  openingScrub.hidden = !motionAllowed.matches;
  replay.hidden = !motionAllowed.matches;
  if (!motionAllowed.matches) {
    stopOpening();
    renderOpening(OPENING_DURATION);
  }
  queueMotionUpdate();
}

openingScrub.addEventListener('input', () => {
  openingWasInteractedWith = true;
  stopOpening();
  if (scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  openingAnchor = scrollY;
  renderOpening(openingScrub.valueAsNumber, true);
});

replay.addEventListener('click', () => {
  openingWasInteractedWith = true;
  window.scrollTo({ top: 0, behavior: 'instant' });
  startOpening();
});

function onPageScroll() {
  if (hero.classList.contains('is-opening') && Math.abs(scrollY - openingAnchor) > 30) {
    stopOpening();
    renderOpening(OPENING_DURATION);
  }
  queueMotionUpdate();
}

heroMotion.addEventListener('change', configureHeroMotion);
motionAllowed.addEventListener('change', configureHeroMotion);
window.addEventListener('scroll', onPageScroll, { passive: true });
window.addEventListener('resize', queueMotionUpdate);
window.addEventListener('load', queueMotionUpdate);
configureGradeMotion();
configureHeroMotion();

const openingImages = [...hero.querySelectorAll('.hero-visual img')];
Promise.allSettled(openingImages.map(image => image.decode())).then(() => {
  if (!openingWasInteractedWith && motionAllowed.matches && scrollY < 24 && !location.hash) {
    startOpening();
  }
});
