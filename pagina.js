// Felices tres meses — historias a pantalla completa para Sara.
// Todo el contenido (textos, cifras, capturas, vales) viene cifrado en datos/h.bin:
// sal (16) | iv (12) | AES-256-GCM, llave PBKDF2-SHA256 de 310 000 iteraciones sobre los dígitos de la clave.
// La clave se pide siempre; no se guarda en el teléfono.
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const entrada = $('#entrada'), form = $('#formClave'), campo = $('#clave'), aviso = $('#aviso'), boton = $('#abrir');
  const hist = $('#historias'), barras = $('#barras'), escenario = $('#escenario');
  const fmt = (n) => Number(n).toLocaleString('es-CO');
  let nodos = [], idx = 0, wa = '', plantilla = '';

  const bin = fetch('datos/h.bin', { cache: 'no-store' }).then((r) => {
    if (!r.ok) throw new Error('datos ' + r.status);
    return r.arrayBuffer();
  });
  bin.catch(() => {}); // si falla, se le dice al abrir

  async function descifrar(clave) {
    const buf = new Uint8Array(await bin);
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
    const llave = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: buf.slice(0, 16), iterations: 310000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(16, 28) }, llave, buf.slice(28));
    return JSON.parse(new TextDecoder().decode(claro));
  }

  function avisar(t, temblar) {
    aviso.textContent = t;
    if (temblar) { form.classList.remove('tiembla'); void form.offsetWidth; form.classList.add('tiembla'); }
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = campo.value.replace(/\D/g, '');
    if (!c) { avisar('escribe la fecha, solo números', true); return; }
    boton.disabled = true; boton.textContent = 'abriendo…'; aviso.textContent = '';
    let datos;
    try { datos = await descifrar(c); }
    catch (e) {
      boton.disabled = false; boton.textContent = 'abrir';
      if (e && e.name === 'OperationError') avisar('casi… inténtalo otra vez', true);
      else avisar('no se pudo cargar, revisa el internet y vuelve a intentar 🙏', true);
      return;
    }
    campo.blur();
    armar(datos);
    entrada.hidden = true; hist.hidden = false;
    history.pushState({ h: 1 }, '');
    mostrar(0);
  });

  // ---------- construir las pantallas ----------
  function pieza(s, tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    e.classList.add('e');
    e.style.setProperty('--d', (s.childElementCount * 0.14) + 's');
    s.appendChild(e);
    return e;
  }

  const tipos = {
    portada(s, p) {
      pieza(s, 'p', 'grande', '🌸');
      pieza(s, 'h1', 'titulo', p.titulo);
      pieza(s, 'p', 'sub', p.sub);
      pieza(s, 'p', 'pista', p.pista);
    },
    numero(s, p) {
      if (p.antes) pieza(s, 'p', 'sub', p.antes);
      pieza(s, 'p', 'num', '0').dataset.n = p.n;
      pieza(s, 'p', 'unidad', p.unidad);
      if (p.nota) pieza(s, 'p', 'nota', p.nota);
    },
    foto(s, p) {
      if (p.antes) pieza(s, 'p', 'sub', p.antes);
      const img = pieza(s, 'img', 'foto');
      img.src = p.img; img.alt = p.alt || ''; img.draggable = false;
      if (p.despues) pieza(s, 'p', 'sub', p.despues);
    },
    texto(s, p) {
      p.lineas.forEach((l) => pieza(s, 'p', 'linea', l));
      if (p.nota) pieza(s, 'p', 'nota', p.nota);
      if (p.boton) pieza(s, 'button', 'sigue', p.boton).addEventListener('click', () => mostrar(idx + 1));
      if (p.fondo && p.fondo.length) {
        const f = document.createElement('div');
        f.className = 'fondo'; f.setAttribute('aria-hidden', 'true');
        s.appendChild(f); s.classList.add('con-fondo'); s.__fondo = p.fondo;
      }
    },
    adivina(s, p) {
      pieza(s, 'p', 'sub', p.pregunta);
      if (p.frase) pieza(s, 'p', 'frase', p.frase);
      const ops = pieza(s, 'div', 'ops');
      const rev = document.createElement('p'); rev.className = 'revela';
      p.opciones.forEach((t, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'op'; b.textContent = t;
        b.addEventListener('click', () => {
          if (rev.classList.contains('si')) return;
          ops.querySelectorAll('.op').forEach((o, j) => o.classList.add(j === p.correcta ? 'bien' : 'mal'));
          const fuerte = document.createElement('strong');
          fuerte.textContent = i === p.correcta ? p.bien : p.mal;
          rev.replaceChildren(fuerte, document.createTextNode(p.revela));
          rev.classList.add('si');
        });
        ops.appendChild(b);
      });
      s.appendChild(rev);
    },
    barras(s, p) {
      if (p.antes) pieza(s, 'p', 'sub', p.antes);
      if (p.titulo) pieza(s, 'p', 'titulo', p.titulo);
      const ancha = p.valores.length <= 6;
      const g = pieza(s, 'div', 'graf' + (ancha ? ' anchas' : ''));
      const max = Math.max(...p.valores);
      p.valores.forEach((v, k) => {
        const i = document.createElement('i');
        i.style.setProperty('--h', Math.max(v / max, 0.015).toFixed(3));
        i.style.setProperty('--k', k);
        if (k === p.resalta) i.className = 'top';
        g.appendChild(i);
      });
      const ej = pieza(s, 'div', 'ejes' + (ancha ? ' anchas' : ''));
      p.etiquetas.forEach((t) => { const sp = document.createElement('span'); sp.textContent = t; ej.appendChild(sp); });
      if (p.nota) pieza(s, 'p', 'nota', p.nota);
    },
    par(s, p) {
      if (p.antes) pieza(s, 'p', 'sub', p.antes);
      const c = pieza(s, 'div', 'par');
      p.items.forEach((it) => {
        const d = document.createElement('div');
        const g = document.createElement('p'); g.className = 'grande'; g.textContent = it.g;
        const t = document.createElement('small'); t.textContent = it.t;
        d.append(g, t); c.appendChild(d);
      });
      if (p.nota) pieza(s, 'p', 'nota', p.nota);
    },
    vales(s, p) {
      pieza(s, 'p', 'titulo', p.titulo);
      pieza(s, 'p', 'nota', p.sub);
      const lista = pieza(s, 'div', 'lista');
      const hechos = leerCanjeados();
      p.items.forEach((it, k) => {
        const v = document.createElement('div'); v.className = 'vale';
        const ico = document.createElement('span'); ico.className = 'ico'; ico.textContent = it.e;
        const t = document.createElement('p'); t.textContent = it.t;
        const a = document.createElement('a');
        a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(plantilla.replace('{vale}', it.t));
        a.target = '_blank'; a.rel = 'noopener';
        const marcar = () => { v.classList.add('canjeado'); a.textContent = 'canjeado ✓'; };
        a.textContent = 'canjear';
        if (hechos.includes(k)) marcar();
        a.addEventListener('click', () => {
          const h = leerCanjeados();
          if (!h.includes(k)) { h.push(k); guardarCanjeados(h); }
          marcar();
        });
        v.append(ico, t, a); lista.appendChild(v);
      });
    },
  };

  function leerCanjeados() {
    try { return JSON.parse(localStorage.getItem('ftm-vales') || '[]'); } catch (e) { return []; }
  }
  function guardarCanjeados(h) {
    try { localStorage.setItem('ftm-vales', JSON.stringify(h)); } catch (e) { /* sin espacio: no pasa nada */ }
  }

  function armar(d) {
    wa = d.wa; plantilla = d.plantilla;
    d.pantallas.forEach((p, k) => {
      const s = document.createElement('section');
      s.className = 'p t' + (k % 6) + ' p-' + p.tipo;
      tipos[p.tipo](s, p);
      escenario.appendChild(s);
      nodos.push(s);
      barras.appendChild(document.createElement('i')).appendChild(document.createElement('b'));
    });
  }

  // ---------- moverse ----------
  function contar(s) {
    s.querySelectorAll('.num').forEach((e) => {
      const n = Number(e.dataset.n);
      if (reducido || document.body.classList.contains('sin-anim')) { e.textContent = fmt(n); return; }
      const t0 = performance.now(), dur = 1200;
      const paso = (t) => {
        const x = Math.min((t - t0) / dur, 1);
        e.textContent = fmt(Math.round(n * (1 - Math.pow(1 - x, 3))));
        if (x < 1 && s.classList.contains('activa')) requestAnimationFrame(paso);
        else e.textContent = fmt(n);
      };
      e.textContent = '0';
      requestAnimationFrame(paso);
    });
  }

  // ---------- frases de ella que flotan de fondo (la carta del cierre) ----------
  // Una cada ~2,6 s en un lugar distinto: aparece, sube despacio y se desvanece (animación de un solo tiro, CSS).
  // [x %, y %, 1 = desde la derecha, 1 = desde abajo]: solo en la franja de arriba y la de abajo (la carta va al centro)
  const LUGARES = [[6, 6, 0, 0], [6, 3, 1, 1], [8, 10, 1, 0], [5, 6, 0, 1], [10, 4, 1, 0], [8, 2, 0, 1]];
  let reloj = 0;
  function susurro(f, it, k) { // it = {r: 'Tú, en septiembre:', t: 'la frase'}
    const [x, y, der, abajo] = LUGARES[k % LUGARES.length];
    const e = document.createElement('p');
    e.className = 'susurro';
    e.style[der ? 'right' : 'left'] = x + '%'; e.style[abajo ? 'bottom' : 'top'] = y + '%';
    const b = document.createElement('b'); b.textContent = it.r + ' ';
    e.append(b, document.createTextNode(it.t));
    e.addEventListener('animationend', () => e.remove());
    f.appendChild(e);
    return e;
  }
  function fondo(s) {
    clearInterval(reloj); reloj = 0;
    document.querySelectorAll('.fondo').forEach((f) => f.replaceChildren());
    const f = s.querySelector('.fondo'); if (!f) return;
    const F = s.__fondo;
    if (reducido || document.body.classList.contains('sin-anim')) { // quieto: las dos primeras, apenas visibles
      F.slice(0, 2).forEach((it, k) => susurro(f, it, k * 3).classList.add('quieto'));
      return;
    }
    let k = 0;
    const otra = () => { if (s.classList.contains('activa')) susurro(f, F[k % F.length], k++); };
    setTimeout(otra, 600);
    reloj = setInterval(otra, 2600);
  }

  function mostrar(n) {
    if (n < 0 || n >= nodos.length) return;
    nodos[idx].classList.remove('activa');
    idx = n;
    const s = nodos[idx];
    s.scrollTop = 0;
    s.classList.add('activa');
    [...barras.children].forEach((b, k) => { b.className = k < idx ? 'hecha' : (k === idx ? 'ahora' : ''); });
    contar(s);
    fondo(s);
  }

  // tocar a la izquierda (30 %) vuelve; en el resto, avanza. Botones, enlaces y la lista de vales no cuentan.
  hist.addEventListener('click', (ev) => {
    if (ev.target.closest('button, a, .lista')) return;
    if (ev.clientX < innerWidth * 0.3) mostrar(idx - 1); else mostrar(idx + 1);
  });
  addEventListener('keydown', (ev) => {
    if (hist.hidden) return;
    if (ev.key === 'ArrowRight' || ev.key === ' ') { ev.preventDefault(); mostrar(idx + 1); }
    if (ev.key === 'ArrowLeft') mostrar(idx - 1);
  });
  // el «atrás» del Android vuelve una pantalla en vez de salirse (salirse obligaría a poner la clave otra vez)
  addEventListener('popstate', () => {
    if (hist.hidden || idx === 0) return;
    mostrar(idx - 1);
    history.pushState({ h: 1 }, '');
  });

  if (window.__PRUEBA) window.__ftm = { mostrar, get idx() { return idx; }, get total() { return nodos.length; } };
})();
