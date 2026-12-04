// =====================================================================
// Previews de los botones del encabezado (LinkedIn, GitHub, ORCID, C.V., Networking)
// ---------------------------------------------------------------------
// Al pasar el cursor (o llegar con Tab) sobre un botón aparece una tarjeta con un
// resumen de lo que hay detrás. En pantallas táctiles no se muestra.
//
//   - GitHub y ORCID: datos en vivo de sus APIs públicas. Se piden al cargar la página
//     (para que la tarjeta salga ya llena) y se guardan 1 hora en localStorage.
//     Si la API falla, se muestran los datos fijos de PERFIL.
//   - LinkedIn: datos fijos (LinkedIn no tiene API pública). Se editan en PERFIL.linkedin.
//   - C.V.: miniatura de la primera página del PDF (ES o EN según el idioma de la página).
//     Si cambias el PDF, regenera la miniatura: assets/docs/CV_ATS/CV-YamithJRA-XX-preview.jpg
//   - Networking: se arma sola con la lista "contactosRed" de js/networking.js.
//
// Los textos se escriben en español; i18n.js los traduce (diccionario en i18n/en/index.js).
// =====================================================================
(function iniciarPreviews() {
    'use strict';

    const PERFIL = {
        github: { usuario: 'YamithR', nombre: 'Yamith Romero', repos: 3 },
        orcid: { id: '0000-0001-9002-533X', nombre: 'Yamith Juseth Romero Aldana' },
        linkedin: {
            url: 'linkedin.com/in/yjra',
            nombre: 'Yamith Juseth Romero Aldana',
            titular: 'Ingeniero Mecatrónico',
            ubicacion: 'Colombia',
            temas: 'Robótica • IoT • Instrumentación • Automatización'
        },
        cv: {
            paginas: 2,
            es: { img: 'assets/docs/CV_ATS/CV-YamithJRA-ES-preview.jpg', idioma: 'Español' },
            en: { img: 'assets/docs/CV_ATS/CV-YamithJRA-EN-preview.jpg', idioma: 'English' }
        }
    };
    const CACHE_MS = 60 * 60 * 1000;   // 1 hora

    // Solo en dispositivos con cursor real
    const conCursor = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;

    const botones = document.querySelectorAll('.hero .contact-icon');
    if (!botones.length) return;

    // ---------- Utilidades ----------
    function el(etiqueta, clase, hijos) {
        const n = document.createElement(etiqueta);
        if (clase) n.className = clase;
        (hijos || []).forEach((h) => { if (h != null) n.append(h); });
        return n;
    }
    // Texto que NO debe traducirse (nombres propios, datos de las APIs)
    function fijo(etiqueta, clase, texto) {
        const n = el(etiqueta, clase, [texto]);
        n.setAttribute('translate', 'no');
        return n;
    }
    const icono = (nombre) => { const i = el('i', 'bi bi-' + nombre); i.setAttribute('aria-hidden', 'true'); return i; };
    const recortar = (s, n) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

    function leerCache(clave) {
        try {
            const c = JSON.parse(localStorage.getItem(clave) || 'null');
            return c && Date.now() - c.t < CACHE_MS ? c.datos : null;
        } catch (e) { return null; }
    }
    function guardarCache(clave, datos) {
        try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), datos })); } catch (e) { /* sin espacio: no pasa nada */ }
    }
    async function pedirJSON(url, cabeceras) {
        const r = await fetch(url, { headers: cabeceras || {} });
        if (!r.ok) throw new Error(url + ' → ' + r.status);
        return r.json();
    }

    // Estructura común: cabecera (foto + título), cuerpo y pie
    function cabecera(imgSrc, titulo, subtitulo, extra, claseImg) {
        const img = el('img', 'pv-avatar' + (claseImg ? ' ' + claseImg : ''));
        img.alt = '';
        img.decoding = 'async';
        if (imgSrc) img.src = imgSrc;
        return el('div', 'pv-cab', [img, el('div', 'pv-cab-txt', [titulo, subtitulo, extra])]);
    }
    function pie(texto, iconoNombre) {
        return el('div', 'pv-pie', [el('span', null, [texto]), icono(iconoNombre || 'box-arrow-up-right')]);
    }
    function dato(valor, etiqueta) {
        const v = fijo('b', null, String(valor));
        return el('span', 'pv-dato', [v, el('span', null, [etiqueta])]);
    }

    // ---------- Tarjetas ----------
    function tarjetaLinkedin() {
        const p = PERFIL.linkedin;
        // Misma foto que muestra el perfil según el tema (oscuro: img1, claro: img2)
        const foto = el('span', 'pv-avatar-tema');
        ['img1', 'img2'].forEach((n, i) => {
            const img = el('img', 'pv-avatar ' + (i === 0 ? 'dark-theme-image' : 'light-theme-image'));
            img.src = 'assets/Profile/' + n + '.jpg';
            img.alt = '';
            foto.append(img);
        });
        const cab = el('div', 'pv-cab', [foto, el('div', 'pv-cab-txt', [
            fijo('strong', 'pv-titulo', p.nombre),
            el('span', 'pv-sub', [p.titular]),
            el('span', 'pv-meta', [icono('geo-alt'), ' ', el('span', null, [p.ubicacion])])
        ])]);
        return el('div', 'pv pv-linkedin', [
            el('div', 'pv-marca', [icono('linkedin'), fijo('span', null, p.url)]),
            cab,
            el('p', 'pv-texto', [p.temas]),
            pie('Ver perfil en LinkedIn')
        ]);
    }

    function tarjetaGithub() {
        const g = PERFIL.github;
        const nombre = fijo('strong', 'pv-titulo', g.nombre);
        const usuario = fijo('span', 'pv-sub', '@' + g.usuario);
        const cab = cabecera('https://github.com/' + g.usuario + '.png?size=96', nombre, usuario);
        const datos = el('div', 'pv-datos', [dato('—', 'repositorios'), dato('—', 'seguidores'), dato('—', 'estrellas')]);
        const lista = el('ul', 'pv-repos');
        const seccion = el('div', 'pv-seccion', [el('span', 'pv-seccion-tit', ['Repositorios recientes']), lista]);
        seccion.hidden = true;
        const t = el('div', 'pv pv-github', [el('div', 'pv-marca', [icono('github'), fijo('span', null, 'github.com/' + g.usuario)]), cab, datos, seccion, pie('Ver perfil en GitHub')]);

        function pintar(d) {
            if (d.avatar) cab.querySelector('img').src = d.avatar;
            if (d.nombre) nombre.textContent = d.nombre;
            const valores = [d.repos, d.seguidores, d.estrellas];
            datos.querySelectorAll('b').forEach((b, i) => { b.textContent = valores[i] == null ? '—' : valores[i]; });
            lista.replaceChildren(...d.recientes.map((r) => {
                const li = el('li', null, [
                    el('div', 'pv-repo-fila', [icono('journal-code'), fijo('span', 'pv-repo-nombre', r.nombre),
                        r.lenguaje ? fijo('span', 'pv-repo-leng', r.lenguaje) : null]),
                    r.descripcion ? fijo('span', 'pv-repo-desc', recortar(r.descripcion, 90)) : null
                ]);
                return li;
            }));
            seccion.hidden = !d.recientes.length;
        }

        (async () => {
            let d = leerCache('preview:github');
            if (!d) {
                try {
                    const base = 'https://api.github.com/users/' + g.usuario;
                    const [u, repos] = await Promise.all([pedirJSON(base), pedirJSON(base + '/repos?per_page=100&sort=pushed')]);
                    const propios = repos.filter((r) => !r.fork && !r.archived);
                    d = {
                        avatar: u.avatar_url,
                        nombre: u.name || g.nombre,
                        repos: u.public_repos,
                        seguidores: u.followers,
                        estrellas: propios.reduce((s, r) => s + (r.stargazers_count || 0), 0),
                        recientes: propios.slice(0, g.repos).map((r) => ({ nombre: r.name, descripcion: r.description, lenguaje: r.language }))
                    };
                    guardarCache('preview:github', d);
                } catch (e) { return; }   // se queda con los datos fijos
            }
            pintar(d);
        })();
        return t;
    }

    function tarjetaOrcid() {
        const o = PERFIL.orcid;
        const nombre = fijo('strong', 'pv-titulo', o.nombre);
        const insignia = fijo('span', 'pv-orcid-logo', 'iD');
        insignia.setAttribute('aria-hidden', 'true');
        const cab = el('div', 'pv-cab', [insignia, el('div', 'pv-cab-txt', [nombre, el('span', 'pv-sub', ['Identificador de investigador'])])]);
        const filas = el('div', 'pv-filas');
        const datos = el('div', 'pv-datos', [dato('—', 'publicaciones')]);
        const ultima = el('div', 'pv-seccion');
        ultima.hidden = true;
        const t = el('div', 'pv pv-orcid', [el('div', 'pv-marca', [icono('person-badge'), fijo('span', null, 'orcid.org/' + o.id)]), cab, filas, datos, ultima, pie('Ver registro en ORCID')]);

        function fila(iconoNombre, org, rol) {
            return el('div', 'pv-fila', [icono(iconoNombre), el('span', null, [fijo('strong', null, org), rol ? fijo('span', 'pv-rol', rol) : null])]);
        }
        function pintar(d) {
            if (d.nombre) nombre.textContent = d.nombre;
            filas.replaceChildren(
                ...d.empleos.map((x) => fila('briefcase', x.org, x.rol)),
                ...d.estudios.map((x) => fila('mortarboard', x.org, x.rol))
            );
            datos.querySelector('b').textContent = d.publicaciones;
            if (d.ultima) {
                ultima.replaceChildren(
                    el('span', 'pv-seccion-tit', ['Publicación más reciente']),
                    el('div', 'pv-pub', [fijo('span', 'pv-pub-tit', recortar(d.ultima.titulo, 110)), d.ultima.anio ? fijo('span', 'pv-pub-anio', d.ultima.anio) : null])
                );
                ultima.hidden = false;
            }
        }

        (async () => {
            let d = leerCache('preview:orcid');
            if (!d) {
                try {
                    const r = await pedirJSON('https://pub.orcid.org/v3.0/' + o.id + '/record', { Accept: 'application/json' });
                    const n = (r.person && r.person.name) || {};
                    const act = r['activities-summary'] || {};
                    const afiliaciones = (grupo) => ((act[grupo] && act[grupo]['affiliation-group']) || []).slice(0, 2).map((g) => {
                        const s = Object.values((g.summaries || [])[0] || {})[0] || {};
                        return { org: s.organization && s.organization.name, rol: s['role-title'] || '' };
                    }).filter((x) => x.org);
                    const obras = ((act.works && act.works.group) || []).map((g) => g['work-summary'][0]);
                    const anio = (w) => (w['publication-date'] && w['publication-date'].year && w['publication-date'].year.value) || '';
                    obras.sort((a, b) => String(anio(b)).localeCompare(String(anio(a))));
                    d = {
                        nombre: [n['given-names'] && n['given-names'].value, n['family-name'] && n['family-name'].value].filter(Boolean).join(' '),
                        empleos: afiliaciones('employments'),
                        estudios: afiliaciones('educations'),
                        publicaciones: obras.length,
                        ultima: obras[0] ? { titulo: obras[0].title.title.value, anio: anio(obras[0]) } : null
                    };
                    guardarCache('preview:orcid', d);
                } catch (e) { return; }
            }
            pintar(d);
        })();
        return t;
    }

    function tarjetaCv() {
        const c = PERFIL.cv;
        const img = el('img', 'pv-cv-img');
        img.alt = '';
        img.decoding = 'async';
        const idioma = fijo('span', null, '');
        const t = el('div', 'pv pv-cv', [
            el('div', 'pv-marca', [icono('file-earmark-pdf'), el('span', null, ['Currículum formato ATS'])]),
            el('div', 'pv-cv-hoja', [img]),
            el('div', 'pv-cv-info', [idioma, el('span', null, [' · ']), el('span', null, [c.paginas + ' páginas'])]),
            pie('Clic para ver o descargar', 'eye')
        ]);
        function porIdioma() {
            const v = document.documentElement.lang === 'en' ? c.en : c.es;
            if (img.getAttribute('src') !== v.img) img.src = v.img;
            idioma.textContent = v.idioma;
        }
        porIdioma();
        document.addEventListener('i18n:cambio', porIdioma);
        // Precarga de la otra versión para que el cambio de idioma sea instantáneo
        [c.es.img, c.en.img].forEach((src) => { const i = new Image(); i.src = src; });
        return t;
    }

    function tarjetaNetworking() {
        const lista = typeof contactosRed !== 'undefined' ? contactosRed : [];
        if (!lista.length) return null;
        const caras = el('div', 'pv-caras', lista.slice(0, 5).map((c) => {
            const iniciales = c.nombre.split(/\s+/).slice(0, 2).map((p) => p[0]).join('');
            if (c.foto) {
                const img = el('img', 'pv-cara');
                img.src = c.foto;
                img.alt = '';
                return img;
            }
            const s = fijo('span', 'pv-cara pv-cara-ini', iniciales);
            s.style.background = c.color || '#475569';
            return s;
        }));
        const personas = el('ul', 'pv-personas', lista.slice(0, 4).map((c) => el('li', null, [
            fijo('strong', null, c.nombre),
            el('span', 'pv-rol', [c.profesion])
        ])));
        const resto = lista.length - 4;
        return el('div', 'pv pv-net', [
            el('div', 'pv-marca', [icono('people'), el('span', null, ['Mi red profesional'])]),
            el('div', 'pv-net-cab', [caras, el('span', 'pv-sub', [lista.length + (lista.length === 1 ? ' contacto' : ' contactos')])]),
            personas,
            resto > 0 ? el('p', 'pv-texto', ['+' + resto]) : null,
            pie('Clic para conocer la red', 'diagram-3')
        ]);
    }

    // ---------- Asignar una tarjeta a cada botón ----------
    function tipoDe(b) {
        const href = b.getAttribute('href') || '';
        if (href.includes('linkedin.com')) return 'linkedin';
        if (href.includes('github.com')) return 'github';
        if (href.includes('orcid.org')) return 'orcid';
        if (b.dataset.bsTarget === '#cvAtsModal') return 'cv';
        if (b.id === 'netBoton') return 'networking';
        return null;
    }
    const fabricas = { linkedin: tarjetaLinkedin, github: tarjetaGithub, orcid: tarjetaOrcid, cv: tarjetaCv, networking: tarjetaNetworking };

    // Contenedor flotante: vive en <body> porque el hero recorta lo que se sale (overflow: hidden)
    const capa = el('div', 'pv-capa');
    capa.setAttribute('aria-hidden', 'true');   // es un resumen visual: el botón ya lleva a todo
    const flecha = el('span', 'pv-flecha');
    capa.append(flecha);
    document.body.append(capa);

    const tarjetas = new Map();   // botón -> tarjeta
    botones.forEach((b) => {
        const tipo = tipoDe(b);
        const f = tipo && fabricas[tipo];
        const t = f && f();
        if (!t) return;
        t.hidden = true;
        capa.append(t);
        tarjetas.set(b, t);
    });

    // ---------- Mostrar / ocultar (sin retardo) ----------
    let actual = null;

    function posicionar(b) {
        const r = b.getBoundingClientRect();
        // El botón crece al pasar el cursor (scale 1.2): se usa su tamaño final, cuyo centro no cambia
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const mitadAlto = (b.offsetHeight * 1.2) / 2;
        const ancho = capa.offsetWidth;
        const alto = capa.offsetHeight;
        const margen = 10;
        const hueco = 12;
        const vw = document.documentElement.clientWidth;

        let x = Math.min(Math.max(cx - ancho / 2, margen), vw - ancho - margen);
        let arriba = cy + mitadAlto + hueco + alto > window.innerHeight && cy - mitadAlto - hueco - alto > 0;
        let y = arriba ? cy - mitadAlto - hueco - alto : cy + mitadAlto + hueco;

        capa.style.left = (x + window.scrollX) + 'px';
        capa.style.top = (y + window.scrollY) + 'px';
        capa.classList.toggle('is-arriba', arriba);
        flecha.style.left = Math.min(Math.max(cx - x, 18), ancho - 18) + 'px';
    }

    function mostrar(b) {
        const t = tarjetas.get(b);
        if (!t) return;
        // Con la lista de networking abierta, su preview sobra
        if (b.id === 'netBoton' && b.classList.contains('is-activo')) { ocultar(); return; }
        if (actual && actual !== b) tarjetas.get(actual).hidden = true;
        actual = b;
        t.hidden = false;
        capa.classList.add('is-visible');
        posicionar(b);
    }

    function ocultar() {
        if (!actual) return;
        tarjetas.get(actual).hidden = true;
        capa.classList.remove('is-visible');
        actual = null;
    }

    tarjetas.forEach((t, b) => {
        b.addEventListener('pointerenter', (e) => {
            if (e.pointerType === 'mouse' && (!conCursor || conCursor.matches)) mostrar(b);
        });
        b.addEventListener('pointerleave', () => { if (actual === b) ocultar(); });
        b.addEventListener('focus', () => { if (b.matches(':focus-visible')) mostrar(b); });
        b.addEventListener('blur', () => { if (actual === b) ocultar(); });
        b.addEventListener('click', ocultar);
    });

    // La tarjeta es solo informativa (pointer-events: none en el CSS): no tapa los botones
    // de tema e idioma que quedan debajo y se cierra apenas el cursor sale del botón.

    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ocultar(); });
    window.addEventListener('resize', ocultar);
    // Si los datos llegan con la tarjeta abierta, su alto cambia: se recoloca
    if (window.ResizeObserver) new ResizeObserver(() => { if (actual) posicionar(actual); }).observe(capa);
})();
