const stage = document.querySelector('.stage');
const stone = document.querySelector('#stone');
const speech = document.querySelector('#speech');
const achievement = document.querySelector('#achievement');
const dialog = document.querySelector('dialog');
const sound = document.querySelector('#sound');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const phrases = [
  'Я спал.',
  'Не трогай меня, я формировался миллионы лет.',
  'Ну и чего ты добился?',
  'Я вообще-то минерал.',
  'У меня каменное сердце.',
  'За такие деньги я ещё и лежу.'
];
let clicks = 0;
let speechTimer;
let audio;

// Короткий глухой стук без загрузки аудиофайлов.
function knock() {
  if (sound.getAttribute('aria-pressed') !== 'true') return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  tone.frequency.setValueAtTime(190, now);
  tone.frequency.exponentialRampToValueAtTime(48, now + 0.1);
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(now + 0.17);
}

sound.addEventListener('click', () => {
  const enabled = sound.getAttribute('aria-pressed') !== 'true';
  if (!audio) audio = new AudioContext();
  audio.resume();
  sound.setAttribute('aria-pressed', String(enabled));
  sound.querySelector('span').textContent = enabled ? 'Звук вкл.' : 'Звук выкл.';
  knock();
});

// Запускаем падение, когда картинка уже доступна.
function land() {
  if (!clicks && !reduced.matches) stage.classList.add('landing');
}
const photo = stone.querySelector('img');
if (photo.complete) land();
else photo.addEventListener('load', land, { once: true });

// Наклоняем только изображение. Кнопка остаётся на месте даже во время прыжка.
document.addEventListener('pointermove', event => {
  if (reduced.matches || event.pointerType !== 'mouse' || dialog.open) return;
  const rect = stage.getBoundingClientRect();
  const x = (event.clientX - rect.left - rect.width / 2) / innerWidth;
  const y = (event.clientY - rect.top - rect.height / 2) / innerHeight;
  photo.style.setProperty('--x', -y * 7 + 'deg');
  photo.style.setProperty('--y', x * 10 + 'deg');
  photo.style.setProperty('--z', x * 3 + 'deg');
});

function jump() {
  if (reduced.matches || stage.classList.contains('spinning')) return;
  stage.classList.remove('landing', 'jumping');
  // Пересчитываем стили, чтобы быстрый повторный клик начал прыжок заново.
  void stage.offsetWidth;
  stage.classList.add('jumping');
}

// Даём Борису закончить прыжок. При очень быстрых кликах сохраняем
// каждую заработанную прокрутку в очереди.
let pendingSpins = 0;
let achievementTimer;

// Планируем одно вращение из очереди и показ сообщения о достижении.
function scheduleSpin() {
  // Даём Борису 850 мс на завершение прыжка. В это время клики по-прежнему учитываются.
  setTimeout(() => {
    // Убираем атрибут hidden, чтобы сообщение стало видимым.
    achievement.hidden = false;

    // Отменяем предыдущий таймер, чтобы он не скрыл новое сообщение раньше времени.
    clearTimeout(achievementTimer);
    // Через 9,2 секунды возвращаем атрибут hidden и прячем сообщение.
    achievementTimer = setTimeout(() => { achievement.hidden = true; }, 9200);

    // Если пользователь включил уменьшение движения, оставляем только сообщение.
    // Очищаем очередь вручную, поскольку без анимации событие animationend не наступит.
    if (reduced.matches) {
      pendingSpins = 0;
      return;
    }

    // Останавливаем прыжок и запускаем CSS-анимацию вращения.
    // Когда она закончится, finishSpin проверит, есть ли ещё вращения в очереди.
    stage.classList.remove('jumping');
    stage.classList.add('spinning');
  }, 850);
}

function finishSpin(event) {
  if (event.animationName !== 'spin') return;
  stage.classList.remove('spinning');
  pendingSpins--;
  if (pendingSpins > 0) scheduleSpin();
}
stage.addEventListener('animationend', finishSpin);
stage.addEventListener('animationcancel', finishSpin);

stone.addEventListener('click', () => {
  clicks++;
  knock();
  jump();
  const options = phrases.filter(text => text !== speech.textContent);
  speech.textContent = options[Math.floor(Math.random() * options.length)];
  clearTimeout(speechTimer);
  speechTimer = setTimeout(() => { speech.textContent = ''; }, 2500);

  if (clicks % 10 === 0) {
    pendingSpins++;
    if (pendingSpins === 1) scheduleSpin();
  }
});

// Смена активного раздела при прокрутке.
const links = document.querySelectorAll('nav a');
function updateNavigation() {
  const specsVisible = document.querySelector('#specs').getBoundingClientRect().top < innerHeight * 0.66;
  const active = specsVisible ? links[1] : links[0];
  if (active.hasAttribute('aria-current')) return;
  links.forEach(link => link.removeAttribute('aria-current'));
  active.setAttribute('aria-current', 'location');
}
window.addEventListener('scroll', updateNavigation, { passive: true });
window.addEventListener('resize', updateNavigation);
updateNavigation();

// Показываем SVG только после движения мыши. До этого работает обычный курсор.
const root = document.documentElement;
const cursor = document.querySelector('#rock-cursor');
function hideCursor() {
  root.classList.remove('using-mouse');
}
function moveCursor(event) {
  if (event.pointerType !== 'mouse') {
    hideCursor();
    return;
  }
  // Острый кончик находится в точке (1, 1) внутри SVG.
  cursor.style.transform = `translate3d(${event.clientX - 1}px, ${event.clientY - 1}px, 0)`;
  root.classList.add('using-mouse');
}
document.addEventListener('pointermove', moveCursor);
document.addEventListener('pointerdown', moveCursor);
root.addEventListener('pointerleave', hideCursor);
window.addEventListener('blur', hideCursor);

// Каждая частица удаляется после завершения своей CSS-анимации.
function particle(parent, className, color) {
  const item = document.createElement('i');
  item.className = className;
  item.style.background = color;
  item.setAttribute('aria-hidden', 'true');
  item.addEventListener('animationend', () => item.remove());
  item.addEventListener('animationcancel', () => item.remove());
  parent.append(item);
  return item;
}

document.addEventListener('pointerdown', event => {
  if (reduced.matches || event.pointerType !== 'mouse') return;
  const parent = dialog.open ? dialog : document.body;
  for (let i = 0; i < 10; i++) {
    const dot = particle(parent, 'dust', i % 2 ? '#887e71' : '#c2b9ae');
    dot.style.left = event.clientX + 'px';
    dot.style.top = event.clientY + 'px';
    dot.style.setProperty('--dx', Math.random() * 76 - 38 + 'px');
    dot.style.setProperty('--dy', Math.random() * 65 - 45 + 'px');
  }
});

const confetti = document.querySelector('#confetti');
function celebrate() {
  if (reduced.matches) return;
  const colors = ['#ff570f', '#ffb315', '#252523', '#64baa9', '#ec785f'];
  for (let i = 0; i < 110; i++) {
    const piece = particle(confetti, 'piece', colors[i % colors.length]);
    piece.style.left = Math.random() * 100 + '%';
    piece.style.animationDelay = Math.random() * 0.6 + 's';
    piece.style.animationDuration = 1.4 + Math.random() * 1.5 + 's';
    piece.style.setProperty('--dx', Math.random() * 300 - 150 + 'px');
  }
}

// Демонстрационная покупка. Никаких запросов и списания денег.
const message = document.querySelector('#question');
const question = message.textContent;
const choices = document.querySelector('#choices');
const closeButton = document.querySelector('#close');

document.querySelector('#buy').addEventListener('click', () => {
  message.textContent = question;
  choices.hidden = false;
  // Модальное окно находится поверх всех обычных элементов страницы.
  dialog.append(cursor);
  dialog.showModal();
});
document.querySelector('#later').addEventListener('click', () => dialog.close());
closeButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  if (!dialog.open) {
    document.body.append(cursor);
    confetti.replaceChildren();
  }
});

document.querySelector('#yes').addEventListener('click', () => {
  choices.hidden = true;
  message.textContent = 'Поздравляем! Теперь у вас есть Борис. Он уже лежит и ждёт встречи с вами.';
  closeButton.focus();
  celebrate();
});
