'use strict';

/* =========================================================================
   Configuração
   ========================================================================= */

// Número do WhatsApp com DDI + DDD, só dígitos. Ex.: '5511912345678'
const WHATSAPP_NUMBER = '5551996956572';

// Mensagem que já vem escrita quando o visitante toca no botão flutuante.
const WHATSAPP_GREETING =
  'Olá, Wiro! Vim do seu site e gostaria de um orçamento para uma churrasqueira.';

/* ========================================================================= */

{
  const SWIPE_THRESHOLD = 40; // px de arraste para trocar de foto no celular

  // Elementos que surgem suavemente quando entram na tela.
  const REVEAL_TARGETS = [
    '.band .wrap > h2',
    '.band .wrap > .sub',
    '.svc',
    '.g-item',
    '.viro-in > *',
    '.step-list li',
    '.contact-in > *',
    '.foot-grid > *',
  ].join(',');
  const REVEAL_STAGGER = 90; // ms entre elementos que aparecem juntos

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const byId = (id) => document.getElementById(id);

  const whatsappDigits = WHATSAPP_NUMBER.replace(/\D/g, '');
  const hasWhatsapp = whatsappDigits.length >= 12 && whatsappDigits.length <= 15;

  const whatsappUrl = (text) =>
    `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(text)}`;

  // Abre o link numa nova aba sem dar à página aberta acesso a esta.
  const openInNewTab = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.append(link);
    link.click();
    link.remove();
  };

  // Troca caracteres de controle por espaço, junta espaços e limita o tamanho.
  const sanitize = (value, maxLength) =>
    String(value)
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLength);

  /* ---------- Menu mobile ---------- */

  function initMenu() {
    const button = byId('menuBtn');
    const nav = byId('nav');
    if (!button || !nav) return;

    const isOpen = () => nav.classList.contains('is-open');
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
    };

    button.addEventListener('click', () => setOpen(!isOpen()));

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        button.focus();
      }
    });
  }

  /* ---------- Galeria com foto ampliada ---------- */

  function initLightbox() {
    const dialog = byId('lb');
    const image = byId('lbImg');
    const thumbs = Array.from(document.querySelectorAll('.g-item'));
    if (!dialog || !image || !thumbs.length || typeof dialog.showModal !== 'function') return;

    let current = 0;

    const show = (index) => {
      current = (index + thumbs.length) % thumbs.length;
      const thumb = thumbs[current].querySelector('img');
      image.src = thumb.src;
      image.alt = thumb.alt;

      // Troca de foto com a galeria já aberta: leve fade.
      if (dialog.open && !prefersReducedMotion) {
        image.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      }
    };
    const showPrev = () => show(current - 1);
    const showNext = () => show(current + 1);

    thumbs.forEach((thumb, index) => {
      thumb.addEventListener('click', () => {
        show(index);
        dialog.showModal();
      });
    });

    byId('lbClose').addEventListener('click', () => dialog.close());
    byId('lbPrev').addEventListener('click', showPrev);
    byId('lbNext').addEventListener('click', showNext);

    // Clique no fundo escuro (fora da foto) fecha.
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') showPrev();
      else if (event.key === 'ArrowRight') showNext();
    });

    let touchStartX = null;
    dialog.addEventListener('touchstart', (event) => {
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });
    dialog.addEventListener('touchend', (event) => {
      if (touchStartX === null) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(deltaX) > SWIPE_THRESHOLD) (deltaX > 0 ? showPrev : showNext)();
    }, { passive: true });

    // Ao fechar, o foco volta para a última foto vista.
    dialog.addEventListener('close', () => thumbs[current].focus());
  }

  /* ---------- Revelar ao rolar ---------- */

  // Sem JS ou com "reduzir movimento" ligado, tudo aparece normalmente.
  function initReveal() {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, order) => {
          const delay = Math.min(order, 5) * REVEAL_STAGGER;
          entry.target.style.setProperty('--reveal-delay', `${delay}ms`);
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.1 });

    document.querySelectorAll(REVEAL_TARGETS).forEach((element) => {
      element.classList.add('reveal');
      observer.observe(element);
    });
  }

  /* ---------- Links diretos para o WhatsApp ---------- */

  // Botão flutuante e link do rodapé (marcados com data-whatsapp).
  // Sem número configurado, continuam levando ao formulário (#contato).
  function initWhatsappLinks() {
    if (!hasWhatsapp) return;

    document.querySelectorAll('[data-whatsapp]').forEach((link) => {
      link.href = whatsappUrl(WHATSAPP_GREETING);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }

  /* ---------- Formulário -> WhatsApp ---------- */

  // Nenhum dado sai do navegador: a mensagem só é montada e aberta no WhatsApp.
  function initQuoteForm() {
    const form = byId('form');
    const error = byId('fErr');
    if (!form || !error) return;

    const nameInput = form.elements.nome;

    const read = (name) => {
      const field = form.elements[name];
      return sanitize(field.value, field.maxLength > 0 ? field.maxLength : 600);
    };

    const showError = (message, field) => {
      error.textContent = message;
      if (field) {
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
    };

    nameInput.addEventListener('input', () => nameInput.removeAttribute('aria-invalid'));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      error.textContent = '';

      const name = read('nome');
      const place = read('local');
      const size = read('medidas');
      const details = read('mensagem');

      if (name.length < 2) {
        showError('Informe seu nome para continuar.', nameInput);
        return;
      }
      if (!hasWhatsapp) {
        showError('O número do WhatsApp ainda não foi configurado neste site.');
        return;
      }

      const message = [
        'Olá, Churrasqueiras WIP!',
        `Nome: ${name}`,
        place && `Local: ${place}`,
        'Quero orçamento de uma churrasqueira giratória em inox sob medida.',
        size && `Medidas: ${size}`,
        details && `Detalhes: ${details}`,
      ].filter(Boolean).join('\n');

      openInNewTab(whatsappUrl(message));
    });
  }

  /* ---------- Rodapé ---------- */

  function initYear() {
    const year = byId('ano');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  initReveal();
  initMenu();
  initLightbox();
  initWhatsappLinks();
  initQuoteForm();
  initYear();
}
