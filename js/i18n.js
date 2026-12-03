// =====================================================================
// Traducción del sitio (español <-> inglés)
// ---------------------------------------------------------------------
// Cómo funciona:
//   - Cada página incluye este archivo al final del <body>:
//       <script src="js/i18n.js" data-pagina="index"></script>
//   - Los textos en inglés están en i18n/en/<pagina>.js (uno por página) y en
//     i18n/en/comun.js (textos compartidos: botones, footer, mensajes de JS).
//     Cada diccionario es { "texto en español": "English text" }.
//   - Al elegir inglés se cargan esos diccionarios y se reemplaza cada texto
//     visible (y los atributos alt, title, placeholder, aria-label, data-titulo).
//     Al volver a español se restauran los originales. No se duplica el HTML.
//   - Los textos que se crean después (por JS) también se traducen solos.
//   - Fechas, duraciones ("2 años 7 meses") y rangos ("Feb 2026 - Actual")
//     se traducen con reglas, sin necesidad de diccionario.
//   - Para que algo NO se traduzca: atributo translate="no" o clase "notranslate".
//   - La elección se guarda (localStorage "idioma") y se aplica en todas las páginas.
// =====================================================================
(function () {
    'use strict';

    const script = document.currentScript;
    const pagina = (script && script.dataset.pagina) || 'index';
    const raiz = script ? new URL('..', script.src) : new URL('./', location.href);
    const CLAVE = 'idioma';
    const ATRIBUTOS = ['alt', 'title', 'placeholder', 'aria-label', 'data-titulo'];
    const SALTAR = 'script,style,noscript,code,pre,kbd,samp,textarea,[translate="no"],.notranslate';

    window.I18N_EN = window.I18N_EN || {};

    let idioma = localStorage.getItem(CLAVE) === 'en' ? 'en' : 'es';
    let dic = null;          // diccionario combinado (comun + página)
    let cargando = null;     // promesa de carga de diccionarios

    const textoOriginal = new WeakMap();   // nodo de texto -> texto en español
    const textoEscrito = new WeakMap();    // nodo de texto -> último texto que escribimos
    const attrEstado = new WeakMap();      // elemento -> { atributo: { orig, escrito } }

    const normalizar = (s) => s.replace(/\s+/g, ' ').trim();

    // ---------- Reglas para textos que cambian (fechas, duraciones) ----------
    const MES_CORTO = { Ene: 'Jan', Feb: 'Feb', Mar: 'Mar', Abr: 'Apr', May: 'May', Jun: 'Jun', Jul: 'Jul', Ago: 'Aug', Sep: 'Sep', Oct: 'Oct', Nov: 'Nov', Dic: 'Dec' };
    const MES_LARGO = { enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August', septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December' };
    const plural = (n, uno, varios) => n + ' ' + (Number(n) === 1 ? uno : varios);

    function patron(k) {
        let m;
        if (k === 'Actual') return 'Current';   // etiqueta de estado en las líneas de tiempo
        // "2 años 7 meses", "3 años", "5 meses"
        if ((m = /^(?:(\d+) años?)?(?: ?(\d+) mes(?:es)?)?$/.exec(k)) && (m[1] || m[2])) {
            return [m[1] && plural(m[1], 'year', 'years'), m[2] && plural(m[2], 'month', 'months')].filter(Boolean).join(' ');
        }
        // "Mes 3 de 8"
        if ((m = /^Mes (\d+) de (\d+)$/.exec(k))) return `Month ${m[1]} of ${m[2]}`;
        // "2 de diciembre de 2026"
        if ((m = /^(\d{1,2}) de ([a-záéíóú]+) de (\d{4})$/i.exec(k)) && MES_LARGO[m[2].toLowerCase()]) {
            return `${MES_LARGO[m[2].toLowerCase()]} ${Number(m[1])}, ${m[3]}`;
        }
        // "Feb 2026 - Abr 2026", "Feb - Ago 2025", "Abr 2026 - Actual", "2015 - 2020", "Actual"
        if (/^(?:(?:Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic|Actual|actual|\d{4})(?:\s*[-–·]\s*|\s+|$))+$/.test(k) && /[A-Za-z]/.test(k)) {
            return k.replace(/\b(Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)\b/g, (x) => MES_CORTO[x])
                .replace(/\b[Aa]ctual\b/g, 'Present');
        }
        return null;
    }

    // Textos armados en JS con partes variables: se traducen las partes por separado
    function compuesto(k, nivel) {
        const t = (s) => buscar(s, nivel + 1);
        const tOIgual = (s) => { const r = t(s); return r == null ? s : r; };
        let m;
        if ((m = /^Clic para ver (.+) en detalle$/.exec(k))) return `Click to view ${tOIgual(m[1])} in detail`;
        if ((m = /^Se relaciona con: (.+)$/.exec(k))) return 'Related to: ' + m[1].split(' · ').map(tOIgual).join(' · ');
        if ((m = /^Yamith Romero con (.+)$/.exec(k))) return `Yamith Romero with ${m[1]}`;
        if ((m = /^(\d+) contactos?$/.exec(k))) return plural(m[1], 'contact', 'contacts');
        if ((m = /^(\d+) proyectos?$/.exec(k))) return plural(m[1], 'project', 'projects');
        if ((m = /^Colección: (.+)$/.exec(k))) return `Collection: ${tOIgual(m[1])}`;
        if ((m = /^Cerrar la colección (.+)$/.exec(k))) return `Close the ${tOIgual(m[1])} collection`;
        if ((m = /^Colección (.+), (\d+) proyectos?$/.exec(k))) return `${tOIgual(m[1])} collection, ${plural(m[2], 'project', 'projects')}`;
        // Título del visor: "Etiqueta (2/5)"
        if ((m = /^(.+) \((\d+)\/(\d+)\)$/.exec(k))) { const r = t(m[1]); if (r != null) return `${r} (${m[2]}/${m[3]})`; }
        // "Cargo · Organización": cada parte por su lado
        if (k.includes(' · ')) {
            const partes = k.split(' · ');
            const tr = partes.map((p) => t(p));
            if (tr.some((x) => x != null)) return tr.map((x, i) => (x == null ? partes[i] : x)).join(' · ');
        }
        return null;
    }

    function buscar(k, nivel = 0) {
        if (!k || !dic || nivel > 3) return null;
        if (Object.prototype.hasOwnProperty.call(dic, k)) return dic[k];
        return patron(k) ?? compuesto(k, nivel);
    }

    function traducir(texto) {
        return buscar(normalizar(texto));
    }

    // Conserva los espacios de los extremos del texto original
    function conEspacios(orig, nuevo) {
        const ini = orig.match(/^\s*/)[0];
        const fin = orig.match(/\s*$/)[0];
        return ini + nuevo + fin;
    }

    const saltar = (el) => !el || !!el.closest(SALTAR);

    // ---------- Aplicar a nodos de texto y atributos ----------
    function procesarTexto(nodo) {
        if (saltar(nodo.parentElement)) return;
        // Si el texto cambió por otra razón (otro script), ese pasa a ser el original
        if (textoEscrito.get(nodo) !== nodo.data) textoOriginal.set(nodo, nodo.data);
        const orig = textoOriginal.get(nodo);
        let destino = orig;
        if (idioma === 'en') {
            const tr = traducir(orig);
            if (tr != null) destino = conEspacios(orig, tr);
        }
        textoEscrito.set(nodo, destino);
        if (nodo.data !== destino) nodo.data = destino;
    }

    function procesarAtributos(el) {
        if (saltar(el)) return;
        let estado = attrEstado.get(el);
        for (const a of ATRIBUTOS) {
            if (!el.hasAttribute(a)) continue;
            if (!estado) { estado = {}; attrEstado.set(el, estado); }
            const actual = el.getAttribute(a);
            const e = estado[a] || (estado[a] = {});
            if (e.escrito !== actual) e.orig = actual;
            let destino = e.orig;
            if (idioma === 'en') {
                const tr = traducir(e.orig);
                if (tr != null) destino = tr;
            }
            e.escrito = destino;
            if (actual !== destino) el.setAttribute(a, destino);
        }
    }

    function procesarArbol(raizNodo) {
        if (raizNodo.nodeType === Node.TEXT_NODE) { procesarTexto(raizNodo); return; }
        if (raizNodo.nodeType !== Node.ELEMENT_NODE) return;
        procesarAtributos(raizNodo);
        raizNodo.querySelectorAll('*').forEach(procesarAtributos);
        const w = document.createTreeWalker(raizNodo, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) procesarTexto(n);
    }

    function aplicar() {
        procesarArbol(document.documentElement);
        document.documentElement.lang = idioma;
        pintarBotones();
        // Para lo que no es texto de la página (p. ej. etiquetas de gráficas en canvas)
        document.dispatchEvent(new CustomEvent('i18n:cambio', { detail: { idioma } }));
    }

    // Lo que otros scripts agreguen o cambien después también se traduce
    const observador = new MutationObserver((cambios) => {
        if (!dic) return;
        for (const c of cambios) {
            if (c.type === 'characterData') procesarTexto(c.target);
            else if (c.type === 'attributes') procesarAtributos(c.target);
            else c.addedNodes.forEach(procesarArbol);
        }
    });

    // ---------- Carga de diccionarios (scripts, para que funcione también sin servidor) ----------
    function cargarScript(ruta) {
        return new Promise((ok) => {
            const s = document.createElement('script');
            s.src = new URL(ruta, raiz).href;
            s.onload = s.onerror = () => ok();
            document.head.appendChild(s);
        });
    }

    function cargarDiccionarios() {
        if (!cargando) {
            cargando = Promise.all([
                cargarScript('i18n/en/comun.js'),
                cargarScript(`i18n/en/${pagina}.js`)
            ]).then(() => {
                dic = Object.assign({}, window.I18N_EN.comun || {}, window.I18N_EN[pagina] || {});
                observador.observe(document.documentElement, {
                    subtree: true, childList: true, characterData: true,
                    attributes: true, attributeFilter: ATRIBUTOS
                });
            });
        }
        return cargando;
    }

    // ---------- Botón de idioma ----------
    function pintarBotones() {
        document.querySelectorAll('[data-cambiar-idioma]').forEach((btn) => {
            const destino = idioma === 'en' ? 'es' : 'en';
            const codigo = btn.querySelector('.lang-codigo');
            if (codigo) codigo.textContent = destino.toUpperCase();
            const etiqueta = destino === 'en' ? 'View in English' : 'Ver en español';
            btn.setAttribute('aria-label', etiqueta);
            btn.title = etiqueta;
        });
    }

    function cambiarIdioma(nuevo) {
        idioma = nuevo;
        localStorage.setItem(CLAVE, idioma);
        if (idioma === 'en') cargarDiccionarios().then(aplicar);
        else aplicar();
    }

    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cambiar-idioma]');
        if (!btn) return;
        btn.classList.remove('is-cambiando');
        void btn.offsetWidth;
        btn.classList.add('is-cambiando');
        cambiarIdioma(idioma === 'en' ? 'es' : 'en');
    });

    // ---------- Inicio ----------
    pintarBotones();
    if (idioma === 'en') {
        // Oculta un instante la página mientras llega el diccionario (evita ver el español primero)
        const estilo = document.createElement('style');
        estilo.textContent = 'html.i18n-cargando body{opacity:0}';
        document.head.appendChild(estilo);
        document.documentElement.classList.add('i18n-cargando');
        const mostrar = () => document.documentElement.classList.remove('i18n-cargando');
        setTimeout(mostrar, 1500);
        cargarDiccionarios().then(() => { aplicar(); mostrar(); });
    }

    // Uso desde la consola / otros scripts
    window.I18N = { traducir, patron, cambiarIdioma, get idioma() { return idioma; }, pagina };
})();
