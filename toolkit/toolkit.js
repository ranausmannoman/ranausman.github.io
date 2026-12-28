// The tools keep their working state in this page. Only explicit exports create files.
(() => {
  const action = name => document.dispatchEvent(new Event('ru:tool-' + name));
  window.RUKit = Object.freeze({
    download(filename, text, mime = 'text/plain') {
      const url = URL.createObjectURL(new Blob([text], {type: mime}));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      action('download');
    },
    async copy(text, status) {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Copied to clipboard.';
        action('copy');
        return true;
      } catch {
        status.textContent = 'Clipboard unavailable. Select the text or use the download instead.';
        return false;
      }
    }
  });
})();
