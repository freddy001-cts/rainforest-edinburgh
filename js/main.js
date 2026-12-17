(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const svgEl = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  /* ---------- Time in Edinburgh, whatever the visitor's clock says ---------- */

  function edinburghNow() {
    const parts = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date()).forEach((p) => { parts[p.type] = p.value; });
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    return { date, time: `${parts.hour}:${parts.minute}`, day: new Date(`${date}T12:00:00Z`).getUTCDay() };
  }

  // "17:30" -> "5.30pm"
  function sayTime(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return `${h % 12 || 12}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
  }

  // events.js is edited by hand. If a typo breaks it, the page must not claim
  // "open now" or "nothing in the diary", so the plain HTML text stays instead.
  const diary = window.RAINFOREST_EVENTS;
  const closedDays = window.RAINFOREST_CLOSED;
  const diaryWorks = Array.isArray(diary) && Array.isArray(closedDays);
  if (!diaryWorks) console.error('js/events.js has a mistake in it, so events are not being shown.');

  function showOpeningStatus() {
    const now = edinburghNow();
    const row = document.querySelector(`#hours [data-day="${now.day}"]`);
    if (!row) return;
    document.querySelectorAll('#hours .today').forEach((r) => r.classList.remove('today'));
    row.classList.add('today');
    const status = $('status');
    if (!diaryWorks || !status) return;
    const { open, close } = row.dataset;
    const closedToday = closedDays.includes(now.date);
    const isOpen = !closedToday && now.time >= open && now.time < close;
    status.classList.toggle('open', isOpen);
    if (closedToday) status.textContent = 'Closed today';
    else if (isOpen) status.textContent = `Open now until ${sayTime(close)}`;
    else if (now.time < open) status.textContent = `Opens today at ${sayTime(open)}`;
    else status.textContent = 'Closed for the day. Opening hours are below';
  }

  /* ---------- Events diary ---------- */

  function showEvents() {
    if (!diaryWorks || !$('event-list')) return;
    const now = edinburghNow();
    const stamp = `${now.date}T${now.time}`;
    const isTime = (t) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    const isDate = (d) => {
      const day = new Date(`${d}T12:00:00Z`);
      return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === d; // rejects 30 February
    };
    const valid = (e) => {
      const ok = e && e.title && isDate(e.date) && isTime(e.start) && isTime(e.end);
      if (!ok) console.warn('Event skipped. It needs a title, a date like 2027-02-14 and times like 18:00.', e);
      return ok;
    };
    // An event that runs past midnight stays up until the end of its own day
    const until = (e) => (e.end && e.end > (e.start || '') ? e.end : '23:59');
    const upcoming = diary
      .filter(valid)
      .filter((e) => `${e.date}T${until(e)}` >= stamp)
      .sort((a, b) => `${a.date}${a.start || ''}`.localeCompare(`${b.date}${b.start || ''}`));
    if (!upcoming.length) {
      $('no-events').firstElementChild.textContent = 'There’s nothing in the diary just now. Follow us on Instagram for news.';
      return;
    }

    const add = (parent, tag, className, text) => {
      const el = document.createElement(tag);
      if (className) el.className = className;
      if (text) el.textContent = text;
      return parent.appendChild(el);
    };
    const list = $('event-list');
    for (const e of upcoming) {
      const day = new Date(`${e.date}T12:00:00Z`);
      const say = (options) => day.toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
      const item = add(list, 'li', 'event');
      const date = add(item, 'time', 'event-date');
      date.dateTime = e.date;
      date.append(say({ weekday: 'short' }));
      add(date, 'b', '', say({ day: 'numeric' }));
      date.append(say({ month: 'short' }));
      const body = add(item, 'div');
      add(body, 'p', 'event-title', e.title);
      const times = [e.start, e.end].filter(Boolean).map(sayTime).join(' to ');
      const meta = [times, e.price].filter(Boolean).join(', ');
      if (meta) add(body, 'p', 'event-meta', meta);
      if (e.text) add(body, 'p', '', e.text);
      if (/^https?:\/\//.test(e.link || '')) {
        const a = add(body, 'a', '', 'Details and booking');
        a.href = e.link;
        a.setAttribute('aria-label', `Details and booking: ${e.title}`);
      }
    }
    list.hidden = false;
    $('no-events').hidden = true;
  }

  /* ---------- Drawings ---------- */

  const bird = ([body, throat, wing]) => `
    <svg viewBox="0 -14 126 100" aria-hidden="true">
      <path class="wing" d="M58 40C54 20 62 2 78-12 80 8 78 26 68 40Z" fill="${wing}" opacity=".7"/>
      <path d="M30 54 2 72 12 72 6 82 20 76 20 84 38 60Z" fill="${wing}"/>
      <path d="M26 58C34 38 54 28 73 27 82 19 96 22 98 31 98 40 88 45 80 49 66 62 44 68 26 58Z" fill="${body}"/>
      <path d="M34 60C50 56 66 48 79 41 84 44 84 46 80 49 66 62 46 66 34 60Z" fill="#fff8e6" opacity=".85"/>
      <path d="M98 31C96 41 88 45 80 48 76 44 76 40 80 36 86 33 92 33 98 31Z" fill="${throat}"/>
      <path d="M96 28 125 24 97 33Z" fill="#26322a"/><circle cx="88" cy="28.5" r="2.2" fill="#0a1706"/>
      <g class="wing">
        <path d="M50 42C32 28 24 10 24-10 44 0 62 18 68 38 64 46 54 47 50 42Z" fill="${wing}"/>
        <path d="M54 40C44 28 34 14 28-4M60 40C52 26 46 18 38 4" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/>
      </g>
    </svg>`;
  const star = '<svg viewBox="0 0 40 40"><path d="M20 2l5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z" fill="#fff3c0" stroke="#e3b93c" stroke-width="1.5"/></svg>';
  const moon = '<svg viewBox="0 0 40 60"><path d="M26 3A28 28 0 1 0 34 56 23 23 0 0 1 26 3Z" fill="#fff3c0" stroke="#e3b93c" stroke-width="1.5"/></svg>';
  const bauble = '<svg viewBox="0 0 40 46"><path d="M16 2h8v7h-8z" fill="#c9a24a"/><circle cx="20" cy="26" r="17" fill="#5fb07a"/><path d="M10 20c2-5 6-7 10-7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></svg>';

  // body, throat, wings
  const BLUE = ['#2767b5', '#123a78', '#5fa3dc'];
  const GREEN = ['#2c8a56', '#c8413a', '#4aa5a0'];
  const ORANGE = ['#d2703a', '#8c2f22', '#e0a53f'];
  const TEAL = ['#1f8a8a', '#e09a2c', '#3f9fb5'];

  // x: percent across the window, len: string length in px, phone: also shown on phones
  const HANGING = [
    { x: 4, len: 106, size: 74, art: bird(BLUE), phone: true },
    { x: 13, len: 92, size: 26, art: star },
    { x: 21, len: 92, size: 66, art: bird(ORANGE), flip: true },
    { x: 31, len: 74, size: 24, art: bauble, phone: true },
    { x: 41, len: 130, size: 78, art: bird(GREEN) },
    { x: 50, len: 84, size: 22, art: star, phone: true },
    { x: 57, len: 165, size: 84, art: bird(TEAL), flip: true },
    { x: 65, len: 108, size: 26, art: moon },
    { x: 74, len: 136, size: 70, art: bird(ORANGE), phone: true },
    { x: 84, len: 90, size: 26, art: bauble },
    { x: 94, len: 210, size: 78, art: bird(BLUE), flip: true, phone: true },
  ];

  let pendulums = [];
  function hangStrings() {
    const box = $('strings');
    if (!box) return;
    // Inner pages keep the left side clear for their heading
    const from = Number(box.dataset.from || 0);
    const phone = innerWidth <= 760;
    const scale = phone ? 0.65 : 1;
    box.textContent = '';
    pendulums = HANGING.filter((h) => h.x >= from && (!phone || h.phone)).map((h, i) => {
      const len = Math.min(h.len, phone ? 150 : 999) * scale;
      const el = document.createElement('div');
      el.className = 'string';
      el.style.left = `${h.x}%`;
      el.style.setProperty('--len', `${len}px`);
      el.style.setProperty('--size', `${h.size * scale}px`);
      el.innerHTML = `<div class="bob">${h.art}</div>`;
      if (h.flip) el.firstChild.style.scale = '-1 1';
      box.append(el);
      return { el, len, x: h.x / 100, angle: i % 2 ? 0.5 : -0.5, speed: 0, phase: i * 1.7 };
    });
  }

  function growGarland() {
    const vine = $('vine');
    if (!vine) return;
    const total = vine.getTotalLength();
    const greens = ['#2f7a41', '#4f9a55', '#79b765', '#26643a'];
    const count = 96;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const p = vine.getPointAtLength(t * total);
      const turn = i % 2 ? 180 + Math.sin(i * 2.3) * 42 : Math.sin(i * 1.9) * 48;
      const size = 0.75 + 0.45 * Math.abs(Math.sin(i * 3.1));
      const g = svgEl('g', { transform: `translate(${p.x} ${p.y}) rotate(${turn}) scale(${size})` });
      const leaf = svgEl('path', { class: 'leaf', d: 'M0 0C-13-10-11-25 0-36 11-25 13-10 0 0Z', fill: greens[i % 4] });
      leaf.style.setProperty('--t', t);
      g.append(leaf);
      $('garland').append(g);
    }
    vine.setAttribute('pathLength', 1);
  }

  let bulbs = [];
  function hangLights() {
    const wire = $('wire');
    if (!wire) return;
    const total = wire.getTotalLength();
    const count = 37;
    bulbs = Array.from({ length: count }, (_, i) => {
      const p = wire.getPointAtLength(((i + 0.5) / count) * total);
      const bulb = svgEl('ellipse', { class: 'bulb', cx: p.x, cy: p.y + 9, rx: 6, ry: 9 });
      bulb.style.setProperty('--tw', `${-(i * 0.73) % 2.8}s`);
      $('lights').append(bulb);
      return bulb;
    });
  }

  /* ---------- Evening arc: 9am to 9pm, driven by scroll ---------- */

  const CLOSING = 8.5 / 12; // 5.30pm as a fraction of 9am to 9pm

  function setEvening(t) {
    if (!$('arc')) return;
    const angle = Math.PI * (1 - t);
    $('orb').setAttribute('transform', `translate(${400 + 350 * Math.cos(angle)} ${400 - 350 * Math.sin(angle)})`);
    $('orb').classList.toggle('day', t < CLOSING);
    $('arc').style.setProperty('--day', Math.min(t, CLOSING));
    $('arc').style.setProperty('--eve', Math.max(0, t - CLOSING));
    bulbs.forEach((b, i) => b.classList.toggle('lit', t * bulbs.length > i));
  }

  function updateEvening() {
    if (!$('arc')) return;
    const r = $('arc').getBoundingClientRect();
    // 0 when the arc enters from below, 1 once it sits in the middle of the screen
    setEvening(clamp((innerHeight - r.top) / (innerHeight * 0.5 + r.height / 2), 0, 1));
  }

  /* ---------- Falling leaves, the passing bird, the climbing vine ---------- */

  function dropLeaves() {
    if (!$('drift')) return;
    const greens = ['#4f9a55', '#2f7a41', '#79b765'];
    const leaves = Array.from({ length: innerWidth > 760 ? 9 : 5 }, (_, i) => `
      <div class="fall" style="--x:${(i * 37 + 8) % 96}%;--s:${16 + (i * 7) % 12}px;--d:${13 + (i * 5) % 9}s;--wait:${2.5 + i * 1.9}s">
        <svg viewBox="-14 -37 28 38"><path d="M0 0C-13-10-11-25 0-36 11-25 13-10 0 0Z" fill="${greens[i % 3]}"/></svg>
      </div>`).join('');
    $('drift').innerHTML = `${leaves}<div class="flyby"><div>${bird(GREEN)}</div></div>`;
  }

  const stem = $('climber').firstElementChild;
  let sprigs = [];
  function growClimber() {
    const total = stem.getTotalLength();
    const greens = ['#2f7a41', '#4f9a55', '#79b765'];
    sprigs = Array.from({ length: 26 }, (_, i) => {
      const at = (i + 1) / 27;
      const p = stem.getPointAtLength(at * total);
      const g = svgEl('g', { transform: `translate(${p.x} ${p.y}) rotate(${i % 2 ? 62 : -62}) scale(${0.8 + (i % 3) * 0.15})` });
      const leaf = svgEl('path', { class: 'sprig', d: 'M0 0C-13-10-11-25 0-36 11-25 13-10 0 0Z', fill: greens[i % 3] });
      g.append(leaf);
      $('climber').append(g);
      return { leaf, at };
    });
    stem.setAttribute('pathLength', 1);
  }

  function climb() {
    const done = clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1);
    stem.style.strokeDashoffset = 1.02 - done * 1.02;
    for (const s of sprigs) s.leaf.classList.toggle('out', done > s.at);
  }

  /* ---------- Photo reels and photo parallax ---------- */

  const reels = [...document.querySelectorAll('.reel')].map((el) => {
    const track = el.firstElementChild;
    // A second set of the same photos lets the row loop without a gap
    for (const img of [...track.children]) {
      const copy = img.cloneNode();
      copy.alt = '';
      track.append(copy);
    }
    const reel = { el, track, dir: Number(el.dataset.drift), x: 0, held: false, resumeAt: 0 };
    const hold = () => { reel.held = true; };
    const letGo = () => { reel.held = false; reel.resumeAt = performance.now() + 1200; };
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(); });
    el.addEventListener('pointerleave', letGo);
    el.addEventListener('touchstart', hold, { passive: true });
    el.addEventListener('touchend', letGo, { passive: true });
    el.addEventListener('touchcancel', letGo, { passive: true });
    el.addEventListener('focus', hold);
    el.addEventListener('blur', letGo);
    // Mouse users can drag; touch already swipes natively
    let from = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      from = { x: e.clientX, left: el.scrollLeft };
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (e) => { if (from) el.scrollLeft = from.left - (e.clientX - from.x); });
    const drop = () => { from = null; el.classList.remove('dragging'); };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    return reel;
  });

  function driftReels(dt, now, scrolled) {
    for (const r of reels) {
      const box = r.el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) continue;
      const loop = r.track.scrollWidth / 2;
      if (r.held || now < r.resumeAt) {
        r.x = r.el.scrollLeft;
        continue;
      }
      // Scrolling the page pushes the photos along faster
      r.x = (r.x + r.dir * (34 * dt + Math.abs(scrolled) * 0.35) + loop) % loop;
      r.el.scrollLeft = r.x;
    }
  }

  const photos = [...document.querySelectorAll('.photo img')];
  function shiftPhotos() {
    for (const img of photos) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const middle = (r.top + r.height / 2) / innerHeight - 0.5;
      img.style.transform = `translateY(${clamp(middle, -0.6, 0.6) * 9}%)`;
    }
  }

  /* ---------- One frame loop for everything that keeps moving ---------- */

  const guide = { el: $('guide'), size: 0, x: -100, y: 200, vx: 0, vy: 0, face: 1, perch: null };
  const perches = [...document.querySelectorAll('[data-perch]')];
  let frame = 0;
  let last = 0;
  let lastScroll = scrollY;

  function swingStrings(dt, time, scrolled) {
    if (!pendulums.length || $('strings').getBoundingClientRect().bottom < 0) return;
    for (const p of pendulums) {
      const wind = Math.sin(time * 0.9 + p.phase) * 0.35;
      const pull = (-1500 / p.len) * Math.sin(p.angle) - 0.9 * p.speed + wind;
      p.speed += pull * dt + scrolled * 0.0012 * Math.sin(p.phase);
      p.angle = clamp(p.angle + p.speed * dt, -1, 1);
      p.el.style.transform = `rotate(${p.angle}rad)`;
    }
  }

  function flyGuide(dt, time) {
    let target = null;
    for (const el of perches) {
      const r = el.getBoundingClientRect();
      if (r.top > 60 && r.top < innerHeight * 0.8) { target = { el, r }; break; }
    }
    guide.el.classList.toggle('on', Boolean(target));
    const { size } = guide;
    let tx = innerWidth + 40;
    let ty = innerHeight * 0.3;
    if (target) {
      // Hover on the far side of the flower so the heading stays readable
      tx = Math.min(innerWidth - size - 24, target.r.left + target.r.width / 2);
      ty = target.r.top - size * 0.5;
    }
    guide.vx += ((tx - guide.x) * 16 - guide.vx * 6.5) * dt;
    guide.vy += ((ty - guide.y) * 16 - guide.vy * 6.5) * dt;
    guide.x += guide.vx * dt;
    guide.y += guide.vy * dt;
    if (Math.abs(guide.vx) > 60) guide.face = Math.sign(guide.vx);
    const arrived = target && Math.hypot(tx - guide.x, ty - guide.y) < 14;
    if (arrived) {
      guide.face = -1;
      if (guide.perch !== target.el) {
        if (guide.perch) guide.perch.classList.remove('visited');
        guide.perch = target.el;
        target.el.classList.add('visited');
      }
    }
    const tilt = arrived ? 20 : clamp(guide.vy * 0.03, -20, 20);
    const bob = Math.sin(time * 3.2) * 3;
    guide.el.style.transform = `translate(${guide.x}px, ${guide.y + bob}px) scaleX(${guide.face}) rotate(${tilt}deg)`;
  }

  function onScroll() {
    updateEvening();
    shiftPhotos();
    climb();
  }

  function tick(now) {
    const dt = clamp((now - last) / 1000, 0, 0.033);
    last = now;
    const scrolled = clamp(scrollY - lastScroll, -80, 80);
    lastScroll = scrollY;
    swingStrings(dt, now / 1000, scrolled);
    flyGuide(dt, now / 1000);
    driftReels(dt, now, scrolled);
    if (scrolled) onScroll();
    frame = requestAnimationFrame(tick);
  }

  const decal = document.querySelector('.decal');

  // Brushing past a string with the pointer pushes it
  function brush(e) {
    if (!frame || !pendulums.length) return;
    const box = $('strings').getBoundingClientRect();
    if (box.bottom < 0) return;
    // The logo sticker leans towards the pointer
    if (decal && e.pointerType === 'mouse') {
      decal.style.setProperty('--ry', `${(e.clientX / innerWidth - 0.5) * 22}deg`);
      decal.style.setProperty('--rx', `${(0.5 - e.clientY / innerHeight) * 16}deg`);
    }
    for (const p of pendulums) {
      const dx = e.clientX - (box.left + p.x * box.width - Math.sin(p.angle) * p.len);
      const dy = e.clientY - (box.top + Math.cos(p.angle) * p.len);
      if (Math.hypot(dx, dy) < 80) p.speed = clamp(p.speed - clamp(e.movementX, -30, 30) * 0.06, -5, 5);
    }
  }

  /* ---------- Reveals and the pause button ---------- */

  function setUpReveals() {
    const targets = document.querySelectorAll('h2, #scene, .tile, .chalk, .group, .sign, .photo, .sticky, .hire, .diary, .hours, .board, .quote, .score, .facts li, .reach li, .form');
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        seen.unobserve(entry.target);
      }
    }, { threshold: 0.15 });
    targets.forEach((el) => {
      el.setAttribute('data-reveal', '');
      seen.observe(el);
    });
  }

  // On the map a bird keeps flying from the tram stop to the door
  const scene = $('scene');
  if (scene) {
    $('scene-bird').insertAdjacentHTML('beforeend', `<g transform="translate(34 -62) scale(-.58 .58)">${bird(ORANGE).replace('<svg ', '<svg width="126" height="100" ')}</g>`);
  }

  function setMotion(on) {
    if (scene) scene[on ? 'unpauseAnimations' : 'pauseAnimations']();
    root.classList.toggle('still', !on);
    $('motion').textContent = on ? 'Pause animation' : 'Play animation';
    cancelAnimationFrame(frame);
    frame = 0;
    if (on) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
      onScroll();
    } else {
      photos.forEach((el) => { el.style.transform = ''; });
      pendulums.forEach((p) => { p.angle = 0; p.speed = 0; p.el.style.transform = ''; });
      setEvening(1);
    }
  }

  function splitHeading(heading) {
    const flower = heading.querySelector('svg');
    const words = heading.textContent.trim().split(' '); // keeps "Rose Street" together
    heading.textContent = '';
    words.forEach((word, i) => {
      const span = document.createElement('span');
      span.className = 'w';
      span.style.setProperty('--i', i);
      span.textContent = word;
      heading.append(span, ' ');
    });
    if (flower) heading.append(flower);
  }

  /* ---------- Enquiry and contact forms ---------- */

  function setUpForm(form) {
    const button = form.querySelector('[type="submit"]');
    const status = form.querySelector('.form-status');
    const label = button.textContent;
    const date = form.elements.date;
    if (date) date.min = edinburghNow().date;

    const tell = (text, ok) => {
      status.textContent = text;
      status.className = `form-status ${ok ? 'sent' : 'failed'}`;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault(); // the browser has already checked the required fields
      const data = Object.fromEntries(new FormData(form));
      button.disabled = true;
      button.textContent = 'Sending…';
      status.textContent = '';
      status.className = 'form-status';
      const giveUp = new AbortController();
      const timer = setTimeout(() => giveUp.abort(), 20000);
      try {
        const reply = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
          signal: giveUp.signal,
        });
        const result = await reply.json();
        if (!reply.ok || String(result.success) !== 'true') throw new Error(result.message || reply.status);
        form.reset();
        tell('Thank you, your message is on its way to us. We’ll reply by email.', true);
      } catch (error) {
        console.error('Form not sent:', error);
        // What they typed stays in the form, and can go by WhatsApp instead
        tell('Sorry, that didn’t send. Please try again, or ', false);
        const skip = (key) => key.startsWith('_');
        const text = Object.entries(data).filter(([k, v]) => v && !skip(k)).map(([k, v]) => `${k}: ${v}`).join('\n');
        const a = document.createElement('a');
        a.href = `https://wa.me/447828260041?text=${encodeURIComponent(text)}`;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'send it on WhatsApp';
        status.append(a, '.');
      } finally {
        clearTimeout(timer);
        status.focus();
        button.disabled = false;
        button.textContent = label;
      }
    });
  }

  /* ---------- Start ---------- */

  showOpeningStatus();
  setInterval(showOpeningStatus, 60000);
  showEvents();
  document.querySelectorAll('[data-form]').forEach(setUpForm);
  $('year').textContent = edinburghNow().date.slice(0, 4);

  document.querySelectorAll('h1, h2').forEach(splitHeading);
  dropLeaves();
  growClimber();
  growGarland();
  hangLights();
  hangStrings();
  guide.el.innerHTML = bird(TEAL);
  guide.size = guide.el.offsetWidth;
  setUpReveals();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // A visitor who pauses the animation keeps it paused on the other pages
  const remember = (paused) => { try { sessionStorage.setItem('paused', paused); } catch { /* private mode */ } };
  const wasPaused = () => { try { return sessionStorage.getItem('paused') === 'true'; } catch { return false; } };
  setMotion(!reduced.matches && !wasPaused());
  reduced.addEventListener('change', () => setMotion(!reduced.matches));
  $('motion').hidden = false;
  $('motion').addEventListener('click', () => {
    const play = root.classList.contains('still');
    remember(!play);
    setMotion(play);
  });
  addEventListener('pointermove', brush, { passive: true });

  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return; // ignore phone toolbars sliding in and out
    width = innerWidth;
    hangStrings();
    guide.size = guide.el.offsetWidth;
    if (frame) onScroll();
  });
})();
