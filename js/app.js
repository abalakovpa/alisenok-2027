import { GIFT_CONFIG } from '../config.js';
import { WinterAudio } from './audio.js';
import { FrostWindow } from './frost.js';
import { SnowAtmosphere, vibrate } from './scenes.js';
import { StarSky } from './starfield.js';

const STORAGE_UNLOCKED_KEY = 'ny_gift_unlocked_v1';

const format = (text) =>
  String(text || '')
    .replaceAll('{nameGenitive}', GIFT_CONFIG.recipientGenitive || GIFT_CONFIG.recipientName)
    .replaceAll('{petGenitive}', GIFT_CONFIG.recipientPetGenitive || GIFT_CONFIG.recipientPetName || GIFT_CONFIG.recipientName)
    .replaceAll('{petName}', GIFT_CONFIG.recipientPetName || GIFT_CONFIG.recipientName)
    .replaceAll('{senderGenitive}', GIFT_CONFIG.senderGenitive || GIFT_CONFIG.senderName)
    .replaceAll('{name}', GIFT_CONFIG.recipientName)
    .replaceAll('{sender}', GIFT_CONFIG.senderName)
    .replaceAll('{year}', String(GIFT_CONFIG.year));

const els = {
  editorialBar: document.getElementById('editorialBar'),
  backBtn: document.getElementById('backBtn'),
  soundToggle: document.getElementById('soundToggle'),
  progressBar: document.getElementById('progressBar'),
  progressSegments: Array.from(document.querySelectorAll('.progress-segment')),
  scenes: Array.from(document.querySelectorAll('.scene')),

  // Scene 0
  coverYear: document.getElementById('coverYear'),
  coverScriptLine1: document.getElementById('coverScriptLine1'),
  coverScriptLine2: document.getElementById('coverScriptLine2'),
  introSubtitle: document.getElementById('introSubtitle'),
  startWithSound: document.getElementById('startWithSound'),
  startWithSoundLabel: document.getElementById('startWithSoundLabel'),
  startSilent: document.getElementById('startSilent'),
  startSilentLabel: document.getElementById('startSilentLabel'),
  returnToCert: document.getElementById('returnToCert'),

  // Scene 1
  sceneFrost: document.getElementById('scene-1'),
  frostHintText: document.getElementById('frostHintText'),
  frostCanvas: document.getElementById('frostCanvas'),
  frostPhoto: document.getElementById('frostPhoto'),
  frostMeterFill: document.getElementById('frostMeterFill'),
  frostGreeting: document.getElementById('frostGreeting'),
  frostMeltBtn: document.getElementById('frostMeltBtn'),
  frostAction: document.getElementById('frostAction'),
  toGarlandBtn: document.getElementById('toGarlandBtn'),
  toGarlandLabel: document.getElementById('toGarlandLabel'),

  // Scene 2
  bulbs: Array.from(document.querySelectorAll('.bulb-item')),
  polaroidStack: document.getElementById('polaroidStack'),
  polaroidNext: document.getElementById('polaroidNext'),
  memoryPhotoNext: document.getElementById('memoryPhotoNext'),
  memoryTitleNext: document.getElementById('memoryTitleNext'),
  memoryCaptionNext: document.getElementById('memoryCaptionNext'),
  polaroidFront: document.getElementById('polaroidFront'),
  polaroidCoverFace: document.getElementById('polaroidCoverFace'),
  polaroidCoverTitle: document.getElementById('polaroidCoverTitle'),
  polaroidCoverHint: document.getElementById('polaroidCoverHint'),
  polaroidPhotoFace: document.getElementById('polaroidPhotoFace'),
  memoryPhoto: document.getElementById('memoryPhoto'),
  memoryTitle: document.getElementById('memoryTitle'),
  memoryCaption: document.getElementById('memoryCaption'),
  garlandProgressText: document.getElementById('garlandProgressText'),
  garlandAction: document.getElementById('garlandAction'),
  toStarBtn: document.getElementById('toStarBtn'),
  toStarLabel: document.getElementById('toStarLabel'),

  // Scene 3
  sceneStar: document.getElementById('scene-3'),
  starSkyCanvas: document.getElementById('starSkyCanvas'),
  starPrompt: document.getElementById('starPrompt'),
  skyFallbackWrap: document.getElementById('skyFallbackWrap'),
  starFallbackBtn: document.getElementById('starFallbackBtn'),
  letterCard: document.getElementById('letterCard'),
  letterTitle: document.getElementById('letterTitle'),
  letterBody: document.getElementById('letterBody'),
  letterSignature: document.getElementById('letterSignature'),
  starAction: document.getElementById('starAction'),
  toGiftBtn: document.getElementById('toGiftBtn'),
  toGiftLabel: document.getElementById('toGiftLabel'),

  // Scene 4
  sceneGift: document.getElementById('scene-4'),
  giftBackdrop: document.getElementById('giftBackdrop'),
  giftWrapView: document.getElementById('giftWrapView'),
  giftHeading: document.getElementById('giftHeading'),
  ribbonBowBtn: document.getElementById('ribbonBowBtn'),
  giftUnlockedView: document.getElementById('giftUnlockedView'),
  giftTabs: Array.from(document.querySelectorAll('.gift-tab')),
  giftPanels: {
    personal: document.getElementById('panel-personal'),
    teacher: document.getElementById('panel-teacher'),
    contact: document.getElementById('panel-contact'),
  },

  personalCertBrand: document.getElementById('personalCertBrand'),
  personalCertTitle: document.getElementById('personalCertTitle'),
  personalCertRecipient: document.getElementById('personalCertRecipient'),
  personalCertDedication: document.getElementById('personalCertDedication'),
  personalCertFrom: document.getElementById('personalCertFrom'),
  toTeacherCertBtn: document.getElementById('toTeacherCertBtn'),
  toTeacherCertLabel: document.getElementById('toTeacherCertLabel'),

  teacherCertHeading: document.getElementById('teacherCertHeading'),
  zoomTeacherCertBtn: document.getElementById('zoomTeacherCertBtn'),
  teacherCertImg: document.getElementById('teacherCertImg'),
  downloadCertLink: document.getElementById('downloadCertLink'),
  downloadCertLabel: document.getElementById('downloadCertLabel'),
  toContactBtn: document.getElementById('toContactBtn'),
  toContactLabel: document.getElementById('toContactLabel'),

  contactHeading: document.getElementById('contactHeading'),
  contactTeacherName: document.getElementById('contactTeacherName'),
  contactHandle: document.getElementById('contactHandle'),
  contactPhone: document.getElementById('contactPhone'),
  contactInstruction: document.getElementById('contactInstruction'),
  contactPreviewText: document.getElementById('contactPreviewText'),
  telegramLinkBtn: document.getElementById('telegramLinkBtn'),
  telegramBtnLabel: document.getElementById('telegramBtnLabel'),
  copyContactBtn: document.getElementById('copyContactBtn'),
  copyBtnLabel: document.getElementById('copyBtnLabel'),
  restartStoryBtn: document.getElementById('restartStoryBtn'),

  // Lightbox & Toast
  certLightbox: document.getElementById('certLightbox'),
  lightboxImg: document.getElementById('lightboxImg'),
  closeLightboxBtn: document.getElementById('closeLightboxBtn'),
  toast: document.getElementById('toast'),
};

const audio = new WinterAudio(GIFT_CONFIG.audio);
const snow = new SnowAtmosphere(document.getElementById('snowCanvas'));

const state = {
  currentScene: 0,
  litBulbs: new Set(),
  activeBulb: null,
  cardAnimating: false,
  starCaught: false,
  starFallbackTimer: null,
  letterRevealTimer: null,
  giftUnlocked: false,
  toastTimer: null,
  lastFrostSpark: 0,
};

let frostWindow = null;
let starSky = null;

function isPreviouslyUnlocked() {
  try {
    return window.localStorage.getItem(STORAGE_UNLOCKED_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveUnlocked() {
  try {
    window.localStorage.setItem(STORAGE_UNLOCKED_KEY, 'true');
  } catch {
    // Игнорируем ограничения приватного режима
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-open');
  if (state.toastTimer) window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    els.toast.classList.remove('is-open');
  }, 2600);
}

function updateSoundButton() {
  const on = audio.enabled;
  els.soundToggle.setAttribute('aria-pressed', String(on));
  els.soundToggle.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
  els.soundToggle.textContent = on ? GIFT_CONFIG.topBar.soundOn : GIFT_CONFIG.topBar.soundOff;
}

function populatePolaroidFace(photoEl, titleEl, captionEl, idx) {
  const memory = GIFT_CONFIG.garlandScene.memories[idx];
  if (!memory) return;
  photoEl.style.setProperty('--photo-pos', memory.position || '50% 35%');
  photoEl.src = memory.photo;
  photoEl.alt = memory.photoAlt;
  titleEl.textContent = format(memory.title);
  captionEl.textContent = format(memory.caption);
}

function getNextMemoryIndex() {
  const total = GIFT_CONFIG.garlandScene.memories.length;
  if (state.activeBulb === null) return 0;
  return (state.activeBulb + 1) % total;
}

function syncNextCard() {
  const nextIdx = getNextMemoryIndex();
  populatePolaroidFace(
    els.memoryPhotoNext,
    els.memoryTitleNext,
    els.memoryCaptionNext,
    nextIdx
  );
}

function preloadMemories() {
  GIFT_CONFIG.garlandScene.memories.forEach((memory) => {
    const img = new Image();
    img.src = memory.photo;
  });
}

function hydrateContent() {
  document.title = format(GIFT_CONFIG.meta.pageTitle);

  updateSoundButton();

  // Scene 0
  els.coverYear.textContent = String(GIFT_CONFIG.year);
  els.coverScriptLine1.textContent = format(GIFT_CONFIG.intro.scriptLine1);
  els.coverScriptLine2.textContent = format(GIFT_CONFIG.intro.scriptLine2);
  els.introSubtitle.textContent = format(GIFT_CONFIG.intro.subtitle);
  els.startWithSoundLabel.textContent = GIFT_CONFIG.intro.startButton;
  els.startSilentLabel.textContent = GIFT_CONFIG.intro.silentButton;
  els.returnToCert.textContent = GIFT_CONFIG.intro.returnButton;
  if (isPreviouslyUnlocked()) {
    els.returnToCert.classList.add('is-visible');
  }

  // Scene 1
  els.frostHintText.textContent = GIFT_CONFIG.frostScene.hint;
  els.frostPhoto.src = GIFT_CONFIG.frostScene.photo;
  els.frostPhoto.alt = GIFT_CONFIG.frostScene.photoAlt;
  els.frostGreeting.textContent = format(GIFT_CONFIG.frostScene.greeting);
  els.frostMeltBtn.textContent = GIFT_CONFIG.frostScene.meltFallbackButton;
  els.toGarlandLabel.textContent = GIFT_CONFIG.frostScene.nextButton;

  // Scene 2
  els.polaroidCoverTitle.textContent = GIFT_CONFIG.garlandScene.coverTitle;
  els.polaroidCoverHint.textContent = GIFT_CONFIG.garlandScene.coverHint;
  els.garlandProgressText.textContent = `Открыто 0 из ${GIFT_CONFIG.garlandScene.memories.length}`;
  els.toStarLabel.textContent = GIFT_CONFIG.garlandScene.nextButton;
  syncNextCard();

  // Scene 3
  els.starPrompt.textContent = GIFT_CONFIG.starScene.hint;
  els.starFallbackBtn.textContent = GIFT_CONFIG.starScene.fallbackButton;
  els.letterTitle.textContent = format(GIFT_CONFIG.starScene.letterTitle);
  els.letterBody.replaceChildren();
  GIFT_CONFIG.starScene.letterParagraphs.forEach((paragraph) => {
    const p = document.createElement('p');
    p.textContent = format(paragraph);
    els.letterBody.appendChild(p);
  });
  els.letterSignature.textContent = format(GIFT_CONFIG.starScene.letterSignature);
  els.toGiftLabel.textContent = GIFT_CONFIG.starScene.nextButton;

  // Scene 4
  const { giftScene } = GIFT_CONFIG;
  els.giftHeading.textContent = giftScene.heading;

  document.getElementById('tab-personal').textContent = giftScene.tabs.personal;
  document.getElementById('tab-teacher').textContent = giftScene.tabs.teacher;
  document.getElementById('tab-contact').textContent = giftScene.tabs.contact;

  els.personalCertBrand.textContent = giftScene.personalCertificate.brandLine;
  els.personalCertTitle.textContent = giftScene.personalCertificate.displayWord;
  els.personalCertRecipient.textContent = format(giftScene.personalCertificate.scriptRecipient);
  els.personalCertDedication.textContent = format(giftScene.personalCertificate.dedication);
  els.personalCertFrom.textContent = format(giftScene.personalCertificate.scriptFrom);
  els.toTeacherCertLabel.textContent = giftScene.personalCertificate.nextButton;

  els.teacherCertHeading.textContent = giftScene.teacherCertificate.heading;
  els.teacherCertImg.src = giftScene.teacherCertificate.image;
  els.teacherCertImg.alt = giftScene.teacherCertificate.imageAlt;
  els.lightboxImg.src = giftScene.teacherCertificate.image;
  els.lightboxImg.alt = giftScene.teacherCertificate.imageAlt;
  els.downloadCertLink.href = giftScene.teacherCertificate.image;
  els.downloadCertLink.download = giftScene.teacherCertificate.downloadName;
  els.downloadCertLabel.textContent = giftScene.teacherCertificate.downloadButton;
  els.toContactLabel.textContent = giftScene.teacherCertificate.nextButton;

  const { teacherContact } = giftScene;
  const cleanHandle = teacherContact.telegramUsername.replace(/^@/, '');
  const message = format(teacherContact.prefilledMessage);
  const tgUrl = `https://t.me/${encodeURIComponent(cleanHandle)}?text=${encodeURIComponent(message)}`;

  els.contactHeading.textContent = teacherContact.heading;
  els.contactTeacherName.textContent = `${teacherContact.teacherLabel}: ${teacherContact.name}`;
  els.contactHandle.textContent = teacherContact.displayHandle || `@${cleanHandle}`;
  if (teacherContact.phone) {
    els.contactPhone.textContent = teacherContact.phone;
    els.contactPhone.href = teacherContact.phoneHref || `tel:${teacherContact.phone.replace(/[^\d+]/g, '')}`;
    els.contactPhone.hidden = false;
  } else {
    els.contactPhone.hidden = true;
  }
  els.contactInstruction.textContent = format(teacherContact.instruction);
  els.contactPreviewText.textContent = message;
  els.telegramLinkBtn.href = tgUrl;
  els.telegramBtnLabel.textContent = teacherContact.telegramButton;
  els.copyBtnLabel.textContent = teacherContact.copyButton;
  els.restartStoryBtn.textContent = teacherContact.restartButton;
}

function goToScene(index) {
  state.currentScene = index;
  window.scrollTo({ top: 0, behavior: 'auto' });

  els.scenes.forEach((sceneEl) => {
    const num = Number(sceneEl.dataset.scene);
    const active = num === index;
    sceneEl.classList.toggle('is-active', active);
    sceneEl.setAttribute('aria-hidden', String(!active));
    if (active) {
      sceneEl.removeAttribute('inert');
    } else {
      sceneEl.setAttribute('inert', '');
    }
  });

  const isCover = index === 0;
  els.editorialBar.classList.toggle('has-backdrop', !isCover);
  els.backBtn.hidden = isCover;
  els.progressBar.dataset.hidden = String(isCover);
  els.progressSegments.forEach((segment) => {
    const step = Number(segment.dataset.step);
    segment.classList.toggle('is-unlocked', step <= index);
  });

  if (index === 1) {
    window.requestAnimationFrame(() => {
      if (frostWindow && !frostWindow.isCleared) {
        frostWindow.resizeAndPaint();
      }
    });
  }

  if (index === 3) {
    if (starSky) {
      window.requestAnimationFrame(() => {
        starSky.start();
      });
    }
    if (!state.starCaught) {
      if (state.starFallbackTimer) window.clearTimeout(state.starFallbackTimer);
      state.starFallbackTimer = window.setTimeout(() => {
        els.skyFallbackWrap.classList.add('is-visible');
      }, 4500);
    }
  } else if (starSky) {
    starSky.pause();
  }
}

function revealFrostComplete() {
  audio.playFrostMelt();
  vibrate([12, 30, 18]);
  els.frostAction.classList.add('is-visible');
  snow.burst(window.innerWidth / 2, window.innerHeight * 0.45, 22);
}

function showMemoryInFrontCard(idx) {
  state.activeBulb = idx;
  els.polaroidCoverFace.hidden = true;
  els.polaroidPhotoFace.hidden = false;
  els.polaroidFront.classList.remove('is-cover');
  populatePolaroidFace(els.memoryPhoto, els.memoryTitle, els.memoryCaption, idx);
}

function activateMemoryFeedback(idx) {
  const isFirstLit = !state.litBulbs.has(idx);
  state.litBulbs.add(idx);

  audio.playBulb(idx);
  vibrate(12);

  els.bulbs.forEach((bulbEl) => {
    const bIdx = Number(bulbEl.dataset.bulbIndex);
    bulbEl.classList.toggle('is-lit', state.litBulbs.has(bIdx));
  });

  const count = state.litBulbs.size;
  const total = GIFT_CONFIG.garlandScene.memories.length;
  els.garlandProgressText.textContent = `Открыто ${count} из ${total}`;

  if (isFirstLit) {
    const rect = els.bulbs[idx].getBoundingClientRect();
    snow.burst(rect.left + rect.width / 2, rect.top + 36, 14);
  }

  if (count >= total) {
    els.garlandAction.classList.add('is-visible');
  }
}

function commitCardSwipe(swipeDirection) {
  if (state.cardAnimating) return;
  state.cardAnimating = true;

  const dir = swipeDirection >= 0 ? 1 : -1;
  const nextIdx = getNextMemoryIndex();
  const frontCard = els.polaroidFront;
  const nextCard = els.polaroidNext;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  activateMemoryFeedback(nextIdx);

  if (reduced) {
    frontCard.style.transition = 'none';
    frontCard.style.transform = '';
    frontCard.style.opacity = '';
    nextCard.style.transition = 'none';
    nextCard.style.transform = '';
    nextCard.style.opacity = '';
    showMemoryInFrontCard(nextIdx);
    syncNextCard();
    state.cardAnimating = false;
    return;
  }

  // Верхняя карта улетает, нижняя живая карта плавно выходит на первый план
  frontCard.style.transition =
    'transform 300ms var(--ease-out), opacity 260ms var(--ease-out)';
  frontCard.style.transform = `translateX(${dir * 125}%) rotate(${dir * 14}deg)`;
  frontCard.style.opacity = '0';

  nextCard.style.transition =
    'transform 300ms var(--ease-out), opacity 260ms var(--ease-out)';
  nextCard.style.transform = 'scale(1) rotate(0deg)';
  nextCard.style.opacity = '1';

  window.setTimeout(() => {
    // Бесшовная подмена без мерцания: нижняя карта уже на позиции scale(1)
    frontCard.style.transition = 'none';
    nextCard.style.transition = 'none';

    showMemoryInFrontCard(nextIdx);
    frontCard.style.transform = 'translateX(0) rotate(0deg)';
    frontCard.style.opacity = '1';

    nextCard.style.transform = 'scale(0.955) rotate(-1.4deg)';
    nextCard.style.opacity = '0.92';
    syncNextCard();

    void frontCard.offsetWidth;

    window.requestAnimationFrame(() => {
      frontCard.style.transition = '';
      frontCard.style.transform = '';
      frontCard.style.opacity = '';
      nextCard.style.transition = '';
      nextCard.style.transform = '';
      nextCard.style.opacity = '';
      state.cardAnimating = false;
    });
  }, 300);
}

function bindPolaroidSwipe() {
  const frontCard = els.polaroidFront;
  const nextCard = els.polaroidNext;
  let startX = 0;
  let startY = 0;
  let currentDx = 0;
  let dragging = false;
  let lockedAxis = null;
  let activePointerId = null;

  frontCard.addEventListener('pointerdown', (e) => {
    if (state.cardAnimating) return;
    dragging = true;
    lockedAxis = null;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    currentDx = 0;
    frontCard.setPointerCapture?.(e.pointerId);
  });

  frontCard.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }

    if (lockedAxis !== 'x') return;
    currentDx = dx;

    const cardWidth = els.polaroidStack.getBoundingClientRect().width || 360;
    const threshold = Math.min(105, Math.round(cardWidth * 0.29));
    const progress = Math.min(1, Math.abs(dx) / threshold);

    frontCard.style.transition = 'none';
    frontCard.style.transform = `translateX(${dx}px) rotate(${dx * 0.045}deg)`;

    const scale = 0.955 + (1 - 0.955) * progress;
    const rot = -1.4 * (1 - progress);
    const op = 0.92 + 0.08 * progress;

    nextCard.style.transition = 'none';
    nextCard.style.transform = `scale(${scale}) rotate(${rot}deg)`;
    nextCard.style.opacity = String(op);
  });

  const finishDrag = (e) => {
    if (!dragging || e.pointerId !== activePointerId) return;
    dragging = false;
    activePointerId = null;

    if (lockedAxis !== 'x') {
      currentDx = 0;
      return;
    }

    const cardWidth = els.polaroidStack.getBoundingClientRect().width || 360;
    const threshold = Math.min(105, Math.round(cardWidth * 0.29));

    if (Math.abs(currentDx) >= threshold) {
      commitCardSwipe(currentDx > 0 ? 1 : -1);
    } else {
      frontCard.style.transition = 'transform 280ms var(--ease-out)';
      frontCard.style.transform = 'translateX(0) rotate(0deg)';

      nextCard.style.transition =
        'transform 280ms var(--ease-out), opacity 280ms var(--ease-out)';
      nextCard.style.transform = 'scale(0.955) rotate(-1.4deg)';
      nextCard.style.opacity = '0.92';

      window.setTimeout(() => {
        if (!dragging && !state.cardAnimating) {
          frontCard.style.transition = '';
          frontCard.style.transform = '';
          nextCard.style.transition = '';
          nextCard.style.transform = '';
          nextCard.style.opacity = '';
        }
      }, 280);
    }
    currentDx = 0;
  };

  frontCard.addEventListener('pointerup', finishDrag);
  frontCard.addEventListener('pointercancel', finishDrag);

  frontCard.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commitCardSwipe(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      commitCardSwipe(1);
    }
  });
}

function handleStarCaught(originEvent) {
  if (state.starCaught) return;
  state.starCaught = true;
  if (state.starFallbackTimer) {
    window.clearTimeout(state.starFallbackTimer);
    state.starFallbackTimer = null;
  }

  audio.playStarCatch();
  vibrate([15, 25, 20]);

  let burstX = window.innerWidth / 2;
  let burstY = window.innerHeight * 0.34;
  if (originEvent && typeof originEvent.clientX === 'number' && originEvent.clientX > 0) {
    burstX = originEvent.clientX;
    burstY = originEvent.clientY;
  }
  snow.burst(burstX, burstY, 26);

  els.sceneStar.classList.add('is-caught');

  const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 380;
  if (state.letterRevealTimer) window.clearTimeout(state.letterRevealTimer);
  state.letterRevealTimer = window.setTimeout(() => {
    els.letterCard.classList.add('is-visible');
    els.starAction.classList.add('is-visible');
  }, delay);
}

function unlockGift(immediate = false) {
  if (state.giftUnlocked && !immediate) return;
  state.giftUnlocked = true;
  saveUnlocked();
  els.returnToCert.classList.add('is-visible');

  const showUnlocked = () => {
    els.giftBackdrop.classList.add('is-opening');
    els.sceneGift.classList.add('is-unlocked');
    els.giftWrapView.classList.add('is-hidden');
    els.giftUnlockedView.classList.add('is-visible');
    selectGiftTab('personal');
  };

  if (immediate) {
    showUnlocked();
    return;
  }

  audio.playGiftOpen();
  vibrate([18, 35, 28]);
  els.giftBackdrop.classList.add('is-opening');

  snow.burst(window.innerWidth / 2, window.innerHeight * 0.52, 36);

  window.setTimeout(showUnlocked, 540);
}

function selectGiftTab(tabKey) {
  els.giftTabs.forEach((tab) => {
    const selected = tab.dataset.giftTab === tabKey;
    tab.setAttribute('aria-selected', String(selected));
  });

  Object.entries(els.giftPanels).forEach(([key, panel]) => {
    panel.classList.toggle('is-active', key === tabKey);
  });
}

function resetStory() {
  audio.playSoftClick();
  state.litBulbs.clear();
  state.activeBulb = null;
  state.cardAnimating = false;
  state.starCaught = false;
  state.giftUnlocked = false;
  if (state.starFallbackTimer) {
    window.clearTimeout(state.starFallbackTimer);
    state.starFallbackTimer = null;
  }
  if (state.letterRevealTimer) {
    window.clearTimeout(state.letterRevealTimer);
    state.letterRevealTimer = null;
  }

  // Сброс сцены 1
  els.frostAction.classList.remove('is-visible');
  if (frostWindow) frostWindow.initOrReset();

  // Сброс сцены 2
  els.bulbs.forEach((bulbEl) => {
    bulbEl.classList.remove('is-lit');
  });
  els.polaroidCoverFace.hidden = false;
  els.polaroidPhotoFace.hidden = true;
  els.polaroidFront.classList.add('is-cover');
  els.polaroidFront.style.transition = '';
  els.polaroidFront.style.transform = '';
  els.polaroidFront.style.opacity = '';
  els.polaroidNext.style.transition = '';
  els.polaroidNext.style.transform = '';
  els.polaroidNext.style.opacity = '';
  syncNextCard();
  els.garlandProgressText.textContent = `Открыто 0 из ${GIFT_CONFIG.garlandScene.memories.length}`;
  els.garlandAction.classList.remove('is-visible');

  // Сброс сцены 3
  els.sceneStar.classList.remove('is-caught');
  els.skyFallbackWrap.classList.remove('is-visible');
  els.letterCard.classList.remove('is-visible');
  els.starAction.classList.remove('is-visible');
  if (starSky) starSky.reset();

  // Сброс сцены 4
  els.giftBackdrop.classList.remove('is-opening');
  els.sceneGift.classList.remove('is-unlocked');
  els.giftWrapView.classList.remove('is-hidden');
  els.giftUnlockedView.classList.remove('is-visible');

  goToScene(0);
}

async function copyTeacherHandle() {
  const value =
    GIFT_CONFIG.giftScene.teacherContact.displayHandle ||
    `@${GIFT_CONFIG.giftScene.teacherContact.telegramUsername.replace(/^@/, '')}`;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      throw new Error('Clipboard API unavailable');
    }
    audio.playSoftClick();
    vibrate(10);
    showToast(GIFT_CONFIG.giftScene.teacherContact.copiedToast);
  } catch {
    const temp = document.createElement('textarea');
    temp.value = value;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      showToast(GIFT_CONFIG.giftScene.teacherContact.copiedToast);
    } catch {
      showToast(`Контакт: ${value}`);
    }
    document.body.removeChild(temp);
  }
}

function bindRibbonDrag() {
  let startX = 0;
  let startY = 0;
  let dragging = false;

  if (els.ribbonBowBtn) {
    els.ribbonBowBtn.addEventListener('pointerdown', (e) => {
      if (state.giftUnlocked) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      els.ribbonBowBtn.setPointerCapture?.(e.pointerId);
    });

    els.ribbonBowBtn.addEventListener('pointermove', (e) => {
      if (!dragging || state.giftUnlocked) return;
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (dist > 34) {
        dragging = false;
        unlockGift(false);
      }
    });

    els.ribbonBowBtn.addEventListener('pointerup', () => {
      dragging = false;
    });

    els.ribbonBowBtn.addEventListener('pointercancel', () => {
      dragging = false;
    });

    els.ribbonBowBtn.addEventListener('click', () => unlockGift(false));
  }
}

function init() {
  preloadMemories();
  hydrateContent();

  frostWindow = new FrostWindow({
    canvas: els.frostCanvas,
    sceneEl: els.sceneFrost,
    meterFill: els.frostMeterFill,
    onBrush: (e) => {
      audio.playFrostBrush();
      if (e && typeof e.clientX === 'number') {
        const now = performance.now();
        if (now - state.lastFrostSpark > 75) {
          state.lastFrostSpark = now;
          snow.burst(e.clientX, e.clientY, 2);
        }
      }
    },
    onClear: revealFrostComplete,
  });

  starSky = new StarSky({
    canvas: els.starSkyCanvas,
    sceneEl: els.sceneStar,
    onCatch: handleStarCaught,
    onTouchSparkle: () => audio.playStarDust(),
  });

  els.backBtn.addEventListener('click', () => {
    audio.playSoftClick();
    if (state.currentScene > 0) {
      goToScene(state.currentScene - 1);
    }
  });

  els.soundToggle.addEventListener('click', () => {
    audio.toggle();
    updateSoundButton();
    if (audio.enabled) audio.playSoftClick();
  });

  document.addEventListener('visibilitychange', () => {
    audio.handleVisibilityChange(document.hidden);
    if (starSky && state.currentScene === 3) {
      if (document.hidden) starSky.pause();
      else starSky.start();
    }
  });

  // Сцена 0
  els.startWithSound.addEventListener('click', () => {
    audio.setEnabled(true);
    updateSoundButton();
    audio.playSoftClick();
    goToScene(1);
  });

  els.startSilent.addEventListener('click', () => {
    audio.setEnabled(false);
    updateSoundButton();
    goToScene(1);
  });

  els.returnToCert.addEventListener('click', () => {
    goToScene(4);
    unlockGift(true);
  });

  // Сцена 1
  els.frostMeltBtn.addEventListener('click', () => frostWindow.meltAll());
  els.toGarlandBtn.addEventListener('click', () => {
    audio.playSoftClick();
    goToScene(2);
  });

  // Сцена 2: свайп по живой стопке
  bindPolaroidSwipe();

  els.toStarBtn.addEventListener('click', () => {
    audio.playSoftClick();
    goToScene(3);
  });

  // Сцена 3: живая комета и кнопка-подсказка
  els.starFallbackBtn.addEventListener('click', () => {
    if (starSky) {
      starSky.triggerCatch();
    } else {
      handleStarCaught();
    }
  });
  els.toGiftBtn.addEventListener('click', () => {
    audio.playSoftClick();
    goToScene(4);
  });

  // Сцена 4
  bindRibbonDrag();
  els.giftTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      audio.playSoftClick();
      selectGiftTab(tab.dataset.giftTab);
    });
  });

  els.toTeacherCertBtn.addEventListener('click', () => {
    audio.playSoftClick();
    selectGiftTab('teacher');
  });

  els.toContactBtn.addEventListener('click', () => {
    audio.playSoftClick();
    selectGiftTab('contact');
  });

  els.downloadCertLink.addEventListener('click', () => {
    showToast(GIFT_CONFIG.giftScene.teacherCertificate.saveHint);
  });

  els.copyContactBtn.addEventListener('click', copyTeacherHandle);
  els.restartStoryBtn.addEventListener('click', resetStory);

  window.addEventListener(
    'resize',
    () => {
      if (state.currentScene === 1 && frostWindow && !frostWindow.isCleared) {
        frostWindow.resizeAndPaint();
      }
      if (state.currentScene === 3 && starSky) {
        starSky.resize();
      }
    },
    { passive: true }
  );

  // Лайтбокс сертификата
  const closeLightbox = () => {
    els.certLightbox.classList.remove('is-open');
  };

  els.zoomTeacherCertBtn.addEventListener('click', () => {
    els.certLightbox.classList.add('is-open');
  });

  els.closeLightboxBtn.addEventListener('click', closeLightbox);
  els.certLightbox.addEventListener('click', (e) => {
    if (e.target === els.certLightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.certLightbox.classList.contains('is-open')) {
      closeLightbox();
    }
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get('scene') === 'gift') {
    goToScene(4);
    unlockGift(true);
  }
}

init();
