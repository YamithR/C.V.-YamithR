// =====================================================================
// Control de los footers de todo el sitio
// ---------------------------------------------------------------------
// Aquí se cambian el texto y la fecha de TODOS los footers del sitio.
// En cada página el footer es solo un contenedor vacío:
//   <footer class="..." data-footer="principal">  -> footer de la página principal (index.html)
//   <footer class="..." data-footer="pagina">     -> footer de proyectos y páginas internas
//   data-footer-nota="..."                        -> línea extra opcional (p. ej. "Todos los derechos reservados.")
// =====================================================================
const FOOTER = {
    nombre: 'Yamith Juseth Romero Aldana. Ingeniero Mecatrónico.',
    plataforma: 'Publicado en GitHub Pages',
    fechaActualizacion: '2026-12-02', // formato AAAA-MM-DD
};

(function controlarFooters() {
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
        'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(FOOTER.fechaActualizacion);
    if (!m) return;
    const fecha = `${Number(m[3])} de ${meses[Number(m[2]) - 1]} de ${m[1]}`;
    const iso = FOOTER.fechaActualizacion;

    const pintar = (el) => {
        const nota = el.dataset.footerNota
            ? `<p class="small mb-1 opacity-75">${el.dataset.footerNota}</p>`
            : '';
        if ((el.dataset.footer || 'pagina') === 'principal') {
            el.innerHTML = `
                <div class="container">
                    <p class="mb-2">${FOOTER.nombre}</p>
                    ${nota}
                    <p class="mt-3 small text-white-50">${FOOTER.plataforma} • Actualizado: <time datetime="${iso}">${fecha}</time></p>
                </div>`;
        } else {
            el.innerHTML = `
                <div class="container">
                    <p class="mb-1">${FOOTER.nombre}</p>
                    ${nota}
                    <p class="small mb-0 opacity-75">Actualizado: <time datetime="${iso}">${fecha}</time></p>
                </div>`;
        }
    };

    const aplicar = () => document.querySelectorAll('footer[data-footer]').forEach(pintar);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar);
    else aplicar();
})();
