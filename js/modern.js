/* ==========================================================================
   Faouzi Rjili — portfolio interactions
   Vanilla JS, no dependencies.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document.documentElement;
  var body = document.body;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var $ = function (selector, context) {
    return (context || document).querySelector(selector);
  };
  var $$ = function (selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  };

  /* ----- Theme ----------------------------------------------------------- */
  var themeToggle = $('.theme-toggle');
  var themeMeta = $('meta[name="theme-color"]');

  function setTheme(theme, persist) {
    doc.setAttribute('data-theme', theme);
    if (persist) {
      try {
        localStorage.setItem('fr-theme', theme);
      } catch (error) {
        /* Private mode: theme simply will not persist. */
      }
    }
    var label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', label);
      themeToggle.setAttribute('title', label);
    }
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#07090c' : '#f3f1e9');
    }
  }

  setTheme(doc.getAttribute('data-theme') === 'light' ? 'light' : 'dark', false);

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      setTheme(doc.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
    });
  }

  /* ----- Mobile navigation ---------------------------------------------- */
  var header = $('#site-header');
  var nav = $('#primary-nav');
  var menuToggle = $('.menu-toggle');

  function closeMenu() {
    if (!menuToggle || !nav) return;
    body.classList.remove('nav-open');
    nav.classList.remove('is-open');
    header.classList.remove('is-menu-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open menu');
  }

  function openMenu() {
    if (!menuToggle || !nav) return;
    body.classList.add('nav-open');
    nav.classList.add('is-open');
    header.classList.add('is-menu-open');
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Close menu');
  }

  if (menuToggle && nav && header) {
    menuToggle.addEventListener('click', function () {
      if (body.classList.contains('nav-open')) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    $$('a', nav).forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && body.classList.contains('nav-open')) {
        closeMenu();
        menuToggle.focus();
      }
    });

    document.addEventListener('click', function (event) {
      if (
        body.classList.contains('nav-open') &&
        !header.contains(event.target)
      ) {
        closeMenu();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 980) closeMenu();
    });
  }

  /* ----- Scroll state, progress and back to top -------------------------- */
  var progressBar = $('#scroll-progress-bar');
  var backToTop = $('#back-to-top');
  var scrollTicking = false;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 16);
    if (backToTop) backToTop.classList.toggle('is-visible', y > 680);

    if (progressBar) {
      var max = doc.scrollHeight - window.innerHeight;
      var progress = max > 0 ? Math.min(y / max, 1) : 0;
      progressBar.style.transform = 'scaleX(' + progress + ')';
    }
    scrollTicking = false;
  }

  window.addEventListener(
    'scroll',
    function () {
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );
  onScroll();

  if (backToTop) {
    backToTop.addEventListener('click', function () {
      window.scrollTo({
        top: 0,
        behavior: reduceMotion.matches ? 'auto' : 'smooth'
      });
    });
  }

  /* ----- Active section in navigation ------------------------------------ */
  var navLinks = $$('.nav__link');
  var sectionIds = navLinks.map(function (link) {
    return link.getAttribute('href');
  });
  var trackedSections = sectionIds
    .map(function (id) {
      return id && id.charAt(0) === '#' ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && trackedSections.length) {
    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = '#' + entry.target.id;
          navLinks.forEach(function (link) {
            link.classList.toggle('is-active', link.getAttribute('href') === id);
          });
        });
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: 0 }
    );
    trackedSections.forEach(function (section) {
      navObserver.observe(section);
    });

    window.addEventListener(
      'scroll',
      function () {
        if ((window.scrollY || window.pageYOffset) < 120) {
          navLinks.forEach(function (link) {
            link.classList.remove('is-active');
          });
        }
      },
      { passive: true }
    );
  }

  /* ----- Reveal on scroll ------------------------------------------------ */
  var revealItems = $$('[data-reveal]');

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.08 }
    );

    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  } else {
    revealItems.forEach(function (item) {
      item.classList.add('is-visible');
    });
  }

  /* ----- Count-up stats -------------------------------------------------- */
  var counters = $$('[data-count]');

  function animateCount(element) {
    var target = parseInt(element.getAttribute('data-count'), 10);
    if (isNaN(target)) return;
    if (reduceMotion.matches) {
      element.textContent = String(target);
      return;
    }
    var duration = 1200;
    var started = null;

    function frame(now) {
      if (started === null) started = now;
      var t = Math.min((now - started) / duration, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      element.textContent = String(Math.round(target * eased));
      if (t < 1) window.requestAnimationFrame(frame);
    }

    window.requestAnimationFrame(frame);
  }

  if ('IntersectionObserver' in window && counters.length) {
    var countObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.7 }
    );
    counters.forEach(function (counter) {
      countObserver.observe(counter);
    });
  }

  /* ----- Portrait tilt --------------------------------------------------- */
  var portrait = $('[data-tilt]');

  if (
    portrait &&
    portrait.parentElement &&
    finePointer.matches &&
    !reduceMotion.matches
  ) {
    var portraitZone = portrait.parentElement;

    portraitZone.addEventListener('pointermove', function (event) {
      var rect = portraitZone.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - 0.5;
      var y = (event.clientY - rect.top) / rect.height - 0.5;
      portrait.style.setProperty('--tilt-y', (x * 5).toFixed(2) + 'deg');
      portrait.style.setProperty('--tilt-x', (-y * 5).toFixed(2) + 'deg');
    });

    portraitZone.addEventListener('pointerleave', function () {
      portrait.style.setProperty('--tilt-y', '0deg');
      portrait.style.setProperty('--tilt-x', '0deg');
    });
  }

  /* ----- Cursor glow ----------------------------------------------------- */
  var cursorGlow = $('.cursor-glow');

  if (cursorGlow && finePointer.matches && !reduceMotion.matches) {
    var cursorFrame = null;
    var cursorX = -999;
    var cursorY = -999;

    function paintCursor() {
      doc.style.setProperty('--cursor-x', cursorX + 'px');
      doc.style.setProperty('--cursor-y', cursorY + 'px');
      cursorFrame = null;
    }

    window.addEventListener(
      'pointermove',
      function (event) {
        cursorX = event.clientX;
        cursorY = event.clientY;
        cursorGlow.classList.add('is-on');
        if (!cursorFrame) cursorFrame = window.requestAnimationFrame(paintCursor);
      },
      { passive: true }
    );

    window.addEventListener('pointerleave', function () {
      cursorGlow.classList.remove('is-on');
    });

    window.addEventListener('blur', function () {
      cursorGlow.classList.remove('is-on');
    });
  }

  /* ----- Project filters ------------------------------------------------- */
  var filters = $$('.filter');
  var projects = $$('.project');
  var projectsGrid = $('#projects');
  var projectCount = $('#project-count');

  function centerLoneProject() {
    if (!projectsGrid) return;

    projects.forEach(function (project) {
      project.classList.remove('is-lone');
    });

    var visible = projects.filter(function (project) {
      return !project.hidden;
    });
    if (!visible.length) return;

    var columns = getComputedStyle(projectsGrid).gridTemplateColumns.split(' ').length;
    if (columns > 1 && visible.length % columns === 1) {
      visible[visible.length - 1].classList.add('is-lone');
    }
  }

  function applyFilter(filter) {
    var visible = 0;

    projects.forEach(function (project) {
      var matches = filter === 'all' || project.getAttribute('data-category') === filter;
      project.hidden = !matches;

      if (matches) {
        visible += 1;
        project.classList.remove('is-entering');
        // Restart the entrance animation for cards coming back in.
        void project.offsetWidth;
        project.classList.add('is-entering');
      }
    });

    filters.forEach(function (button) {
      var isActive = button.getAttribute('data-filter') === filter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    if (projectCount) {
      projectCount.textContent = visible + (visible === 1 ? ' project' : ' projects');
    }

    centerLoneProject();
  }

  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      applyFilter(button.getAttribute('data-filter') || 'all');
    });
  });

  var loneResizeTimer;
  window.addEventListener('resize', function () {
    window.clearTimeout(loneResizeTimer);
    loneResizeTimer = window.setTimeout(centerLoneProject, 120);
  });

  centerLoneProject();

  /* ----- Contact form ---------------------------------------------------- */
  var contactForm = $('#contact-form');

  if (contactForm) {
    var formStatus = $('[data-form-status]', contactForm);
    var submitButton = $('button[type="submit"]', contactForm);
    var buttonLabel = $('[data-button-label]', contactForm);
    var defaultLabel = buttonLabel ? buttonLabel.textContent : 'Send message';
    var honey = $('[name="_honey"]', contactForm);
    var ajaxEndpoint =
      contactForm.getAttribute('data-ajax-endpoint') || contactForm.action;
    var directEmail = 'faouzi.rjili@supcom.tn';

    function fieldValue(name) {
      var field = contactForm.querySelector('[name="' + name + '"]');
      return field ? field.value.trim() : '';
    }

    function emailFallback() {
      var name = fieldValue('name');
      var email = fieldValue('email');
      var subject = fieldValue('subject') || 'Hello from your portfolio';
      var body = fieldValue('message');

      if (name || email) {
        body += '\n\n--\n';
        if (name) body += name + '\n';
        if (email) body += email + '\n';
      }

      return (
        'mailto:' +
        directEmail +
        '?subject=' +
        encodeURIComponent('Portfolio: ' + subject) +
        '&body=' +
        encodeURIComponent(body)
      );
    }

    function setStatus(message, isError, withEmailFallback) {
      if (!formStatus) return;
      formStatus.textContent = message;
      formStatus.classList.toggle('is-error', !!isError);

      if (withEmailFallback) {
        var link = document.createElement('a');
        link.href = emailFallback();
        link.textContent = 'Send this as an email instead';
        link.setAttribute(
          'aria-label',
          'Send this message as an email to ' + directEmail
        );
        link.addEventListener('click', function () {
          link.href = emailFallback();
        });
        formStatus.appendChild(link);
        formStatus.appendChild(document.createTextNode('.'));
      }
    }

    function setLoading(isLoading) {
      if (submitButton) {
        submitButton.disabled = isLoading;
        if (isLoading) {
          submitButton.setAttribute('data-state', 'loading');
        } else {
          submitButton.removeAttribute('data-state');
        }
      }
      if (buttonLabel) {
        buttonLabel.textContent = isLoading ? 'Sending…' : defaultLabel;
      }
    }

    function postMessage() {
      var payload = new FormData(contactForm);
      if (payload.delete) payload.delete('_next');

      var options = {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: payload,
        cache: 'no-store'
      };
      var controller = null;
      var timer = null;

      if (typeof window.AbortController === 'function') {
        controller = new window.AbortController();
        options.signal = controller.signal;
        timer = window.setTimeout(function () {
          controller.abort();
        }, 15000);
      }

      function clearTimer() {
        if (timer) window.clearTimeout(timer);
      }

      return fetch(ajaxEndpoint, options).then(
        function (response) {
          clearTimer();
          return response
            .json()
            .catch(function () {
              return {};
            })
            .then(function (data) {
              if (!response.ok) {
                var failure = new Error(data.message || 'Request failed');
                failure.status = response.status;
                throw failure;
              }
              if (data.success === true || data.success === 'true') return data;
              var rejected = new Error(data.message || 'Request failed');
              rejected.status = response.status;
              throw rejected;
            });
        },
        function (error) {
          clearTimer();
          throw error;
        }
      );
    }

    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();

      if (formStatus) {
        formStatus.textContent = '';
        formStatus.classList.remove('is-error');
      }

      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      // Quietly ignore the honeypot, but do not tell the bot.
      if (honey && honey.value) return;

      if (window.location.protocol === 'file:') {
        setStatus('This form needs a web server to send. ', true, true);
        return;
      }

      setLoading(true);

      postMessage()
        .catch(function (error) {
          // FormSubmit's occasional Cloudflare 5xx is usually transient,
          // so give it one quick retry before falling back to email.
          if (error && error.status >= 500 && error.status < 600) {
            return new Promise(function (resolve) {
              window.setTimeout(resolve, 1200);
            }).then(postMessage);
          }
          throw error;
        })
        .then(function () {
          contactForm.reset();
          if (submitButton) submitButton.setAttribute('data-state', 'success');
          if (buttonLabel) buttonLabel.textContent = 'Message sent';
          setStatus('Thanks, got it. I’ll reply as soon as I can.', false, false);

          window.setTimeout(function () {
            if (submitButton) {
              submitButton.disabled = false;
              submitButton.removeAttribute('data-state');
            }
            if (buttonLabel) buttonLabel.textContent = defaultLabel;
          }, 5000);
        })
        .catch(function () {
          setLoading(false);
          setStatus('That didn’t go through. ', true, true);
        });
    });
  }

  /* ----- Clock, year and command shortcut hint --------------------------- */
  function updateClock() {
    var formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Tunis',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (error) {
      formatter = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    }
    var time = formatter.format(new Date());
    var footerTime = $('#local-time');
    var contactTime = $('#contact-time');
    if (footerTime) footerTime.textContent = 'Tunis · ' + time + ' local';
    if (contactTime) contactTime.textContent = 'Tunis · ' + time;
  }

  updateClock();
  window.setInterval(updateClock, 30000);

  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  var shortcutKbd = $('.command-trigger .kbd');
  var isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '');
  if (shortcutKbd) shortcutKbd.textContent = isMac ? '⌘K' : 'Ctrl K';

  /* ----- Command palette ------------------------------------------------- */
  var palette = $('#command-palette');
  var paletteInput = $('#command-input');
  var paletteList = $('#command-list');
  var commandEmpty = $('#command-empty');
  var paletteOpeners = $$('[data-command-open]');
  var commandItems = paletteList ? $$('.cmdk__item', paletteList) : [];
  var activeCommand = 0;

  function visibleCommands() {
    return commandItems.filter(function (item) {
      var row = item.parentElement;
      return row && !row.classList.contains('is-hidden');
    });
  }

  function highlightCommand(index) {
    var visible = visibleCommands();
    if (!visible.length) {
      commandItems.forEach(function (item) {
        item.classList.remove('is-active');
        item.removeAttribute('aria-selected');
      });
      return;
    }
    activeCommand = (index + visible.length) % visible.length;
    commandItems.forEach(function (item) {
      item.classList.remove('is-active');
      item.removeAttribute('aria-selected');
    });
    visible[activeCommand].classList.add('is-active');
    visible[activeCommand].setAttribute('aria-selected', 'true');
    visible[activeCommand].scrollIntoView({ block: 'nearest' });
  }

  function filterCommands(query) {
    var term = query.trim().toLowerCase();
    var shown = 0;

    commandItems.forEach(function (item) {
      var row = item.parentElement;
      var haystack = (item.textContent + ' ' + (item.getAttribute('href') || '')).toLowerCase();
      var matches = !term || haystack.indexOf(term) !== -1;
      if (row) row.classList.toggle('is-hidden', !matches);
      if (matches) shown += 1;
    });

    if (commandEmpty) commandEmpty.hidden = shown !== 0;
    activeCommand = 0;
    highlightCommand(0);
  }

  function openPalette() {
    if (!palette) return;
    if (typeof palette.showModal === 'function') {
      if (!palette.open) palette.showModal();
    } else {
      palette.setAttribute('open', '');
    }
    body.classList.add('palette-open');
    if (paletteInput) {
      paletteInput.value = '';
      filterCommands('');
      window.setTimeout(function () {
        paletteInput.focus();
      }, 30);
    }
  }

  function closePalette() {
    if (!palette) return;
    if (typeof palette.close === 'function' && palette.open) {
      palette.close();
    } else {
      palette.removeAttribute('open');
    }
    body.classList.remove('palette-open');
  }

  paletteOpeners.forEach(function (button) {
    button.addEventListener('click', openPalette);
  });

  if (palette) {
    palette.addEventListener('click', function (event) {
      if (event.target === palette) closePalette();
    });

    palette.addEventListener('close', function () {
      body.classList.remove('palette-open');
      commandItems.forEach(function (item) {
        item.classList.remove('is-active');
        item.removeAttribute('aria-selected');
      });
    });

    commandItems.forEach(function (item) {
      item.addEventListener('click', function () {
        closePalette();
      });
    });
  }

  if (paletteInput) {
    paletteInput.addEventListener('input', function () {
      filterCommands(paletteInput.value);
    });
  }

  document.addEventListener('keydown', function (event) {
    var activeTag = document.activeElement ? document.activeElement.tagName : '';
    var typing = /INPUT|TEXTAREA|SELECT/.test(activeTag);

    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      event.key.toLowerCase() === 'k'
    ) {
      event.preventDefault();
      if (palette && palette.open) {
        closePalette();
      } else {
        openPalette();
      }
      return;
    }

    if (
      event.key === '/' &&
      !typing &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      event.preventDefault();
      openPalette();
      return;
    }

    if (!palette || !palette.open) return;

    if (event.key === 'ArrowDown' && visibleCommands().length) {
      event.preventDefault();
      highlightCommand(activeCommand + 1);
    } else if (event.key === 'ArrowUp' && visibleCommands().length) {
      event.preventDefault();
      highlightCommand(activeCommand - 1);
    } else if (event.key === 'Enter') {
      var visible = visibleCommands();
      if (visible[activeCommand]) {
        event.preventDefault();
        visible[activeCommand].click();
      }
    }
  });
})();
