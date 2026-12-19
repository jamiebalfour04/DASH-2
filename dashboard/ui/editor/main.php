<?php
$editorOptions = $this->dashboard->getConfigOption('dashboard');
$editorCss = $editorOptions['custom_css'] ?? '';
?>
<script>
(function () {
  const field = document.querySelector('textarea[data-dash-editor]');
  if (!field) return;
  const root = new URL(<?= json_encode(rtrim(DASHBOARD_PATH, '/').'/', JSON_HEX_TAG) ?>, document.baseURI);
  const css = <?= json_encode($editorCss, JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
  const local = new URL('ui/editor/', root);
  const post = field.dataset.dashEditor === 'post';
  const original = field.value;

  // DASH stores one HTML field. Keep legacy custom blocks intact in source mode.
  if (/<(css|js)>/i.test(original)) {
    field.insertAdjacentText('beforebegin', 'Editing HTML directly to preserve embedded CSS or JavaScript.');
    return;
  }

  function initialise() {
    let editor;
    try {
      editor = JBEdit.init(field.id, {
        height: field.closest('#front_notes') ? 380 : 600,
        enableCss: false,
        enableJs: false
      });
      if (field.closest('#front_notes') && typeof editor.hideFooter === 'function') {
        editor.hideFooter(true);
      }
      if (post) {
        const endpoint = new URL('upload.php', root).href;
        editor.setImageUploadURL(endpoint).setMediaUploadURL(endpoint);
      }
      if (typeof css === 'string' && css.trim()) editor.setContentCSS(css);
      editor.ready.then(async () => {
        const doc = editor.frame.contentDocument;
        const form = field.form;
        if (field.dataset.dashEditor === 'note' && form &&
            /\/action\/new[-_]note\/?$/.test(new URL(form.action).pathname)) {
          const title = form.querySelector('input[name="title"]');
          const box = doc.getElementById('title');
          if (title && box && editor.addTitleBox && editor.setTitle && editor.getTitle) {
            editor.addTitleBox();
            editor.setTitle(title.value);
            box.placeholder = 'Note title';
            box.setAttribute('aria-label', 'Note title');
            const syncTitle = () => { title.value = editor.getTitle(); };
            box.addEventListener('input', syncTitle);
            // DASH serialises AJAX forms on the submit button click.
            form.addEventListener('click', event => {
              if (event.target.closest('button[type="submit"]')) syncTitle();
            }, true);
            form.addEventListener('submit', syncTitle);
            form.addEventListener('reset', () => setTimeout(() => editor.setTitle(title.value), 0));
            (title.closest('.pill') || title).style.display = 'none';
          }
        }
        await doc.fonts.ready;
        if (doc.body.classList.contains('icons')) return;
        // Hosted fonts may be blocked by cross-origin restrictions.
        const font = new editor.frame.contentWindow.FontFace('JBIcons',
          'url("' + new URL('icons/icomoon.woff', local).href + '") format("woff")');
        doc.fonts.add(await font.load());
        doc.body.classList.add('icons');
      }).catch(() => console.warn('DASH could not load JBEdit icons.'));
    } catch (error) {
      if (editor) editor.destroy();
      field.value = original;
      console.warn('DASH is using the HTML textarea.', error);
    }
  }

  function load(url, fallback) {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => window.JBEdit ? initialise() : fallback();
    script.onerror = fallback;
    document.head.append(script);
  }
  if (window.JBEdit) initialise();
  else load('https://jamiebalfour.scot/open-libraries/jbedit/jbedit.min.js', () =>
    load(new URL('jbedit.js', local).href, () => console.warn('DASH is using the HTML textarea.')));
})();
</script>
